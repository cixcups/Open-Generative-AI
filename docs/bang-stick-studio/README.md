# Bang Stick AI Studio — Product Plan

## Purpose

Customize this open-source generative media workspace into a private production office for the Bang Stick channel. The first milestone is branding and a safe foundation; later milestones will add channel-specific production workflows.

## Product principles

1. Prefer free and self-hostable tools where quality and device constraints allow.
2. Never trigger a paid cloud generation, subscription, or credit purchase without explicit user approval.
3. Keep API keys private. Never commit credentials, tokens, generated secrets, or personal account data.
4. Preserve the official Bang Stick character references. Do not redesign the round white head, exactly two black hair tufts, black slim stick body, white gloves, white shoes, face, or proportions.
5. Distinguish the official 2D and 3D character references; do not mix styles within one production.
6. Prioritize real character animation and full-joint movement over slideshow or text-heavy motion graphics when an animation is requested.
7. Default video canvas: vertical 9:16 for Shorts, unless the user specifies another format.
8. Keep narration optional. The user may request a silent video or prepare narration separately.
9. Do not publish, upload, or schedule a video without the user's approval of the final video.
10. Keep the mobile browser experience usable, especially on Android.

## Character Library milestone

A first browser-only Character Library is available at `/character-library`, with a shortcut in the studio header. It separates 2D and 3D references and stores user-uploaded images as Blobs in IndexedDB on the current device. The images are not sent to the server or model providers by this library. Browser/site-data deletion may remove them. The library is not yet connected to image/video generation prompts; that integration is a later milestone.

## Script Room milestone

A local-first Script Room is available at `/script-room`, with a shortcut in the studio header. It supports project metadata, the main script, research/fact-check notes, scene-by-scene timing, narration/dialogue, visual direction, character/camera motion, and music/SFX notes. It autosaves to localStorage in the current browser and can export a JSON backup or copy a production brief. It does not call a model API or upload the project. Browser/site-data deletion may remove the local project.

## Planned workspaces

- **Character Library:** reference images, approved character variants, style notes, and reusable prompts.
- **Script Room:** available locally at `/script-room`; Indonesian scripts, scene breakdowns, timing, and fact-check notes.
- **Image Studio:** scene art and background generation, with explicit model-cost disclosure.
- **Animation Studio:** character motion, camera movement, scene continuity, and clip assembly.
- **Audio Room:** narration drafts, voice assets, ambience, and sound effects; audio remains optional.
- **Quality Control Studio:** available at `/quality-control`; locally previews a selected video, reads basic dimensions/duration, and provides a Bang Stick format, character, animation, audio, and story checklist with report export.
- **Production Agents:** scriptwriter, researcher, art director, animator, editor, and quality reviewer.
- **Workflow Board:** available at `/production-workflow`; tracks each production stage, notes, progress, and a local final-video approval checkpoint. It does not upload or publish.

## Cost and execution policy

The upstream project includes cloud-model integrations. Open-source application code does not make those model endpoints free. Each generation workflow must identify whether it uses a free local runtime, a free-tier service, or a paid API. Paid routes must be opt-in and must show the expected credit or cost impact before execution.

The web app and mobile browser do not automatically provide local GPU inference. Local model execution may require the desktop application, compatible hardware, large model downloads, and substantial RAM/VRAM. Do not promise free high-quality video generation on a phone.

## Delivery phases

1. **Foundation and branding:** app metadata and this project specification.
2. **Character library:** upload and reuse approved Bang Stick reference assets without changing their design.
3. **Shorts production workflow:** available as a local-first board at `/production-workflow`; tracks script → scenes → references → assets → animation → edit → review.
4. **Quality controls:** available at `/quality-control`; checks browser-readable aspect ratio, dimensions, and duration, plus a manual checklist for frame rate, codec, character consistency, animation, audio, story, and final viewing.
5. **Agent orchestration:** connect production roles with checkpoints and transparent task status.
6. **Deployment:** configure a free hosting path where feasible, with clear limits for build minutes, storage, bandwidth, and model costs.

## Approval gates

- No paid API usage without permission.
- No automatic upload or publication.
- No merge of a proposed change into the default branch until the user has reviewed it.
- Keep experimental changes on a separate feature branch and provide a reviewable pull request.


## Production Workflow milestone

A local-first Production Workflow board is available at `/production-workflow`, linked from the studio header. It tracks seven stages (script/research, scene breakdown, references, assets, animation, editing/audio, and final quality review), per-stage status and notes, overall progress, and a separate human final-video approval checkbox. It autosaves in localStorage and exports a JSON backup or copies a text summary. Changing any stage status clears the final approval marker so the latest video must be reviewed again. The approval marker is only a local record; there is no upload, scheduling, publishing, generator call, or paid API integration.


## Quality Control Studio milestone

A local-only Quality Control Studio is available at `/quality-control`, linked from the studio header. The user can select a local video for browser preview and basic metadata inspection (width, height, duration, and aspect ratio), then complete a manual checklist for 9:16 format, Full HD resolution, frame rate, codec, duration, official Bang Stick identity, 2D/3D separation, full-joint animation, visual integration, continuity, narration, audio balance, captions, factual accuracy, opening/ending, and full playback review. It can copy or export a plain-text QC report. The video is not uploaded. Browser metadata cannot reliably validate FPS, codec, bitrate, audio quality, lip-sync, animation quality, or character identity; those require manual inspection in a suitable editor/player. Checklist completion is not automatic certification and does not grant publication approval.


## Animation Production Studio milestone

A local-first Animation Production Studio is available at `/animation-studio`. It provides project settings, scene timeline and duration, per-scene action/expression/background/lighting/camera direction, editable joint-angle blocking, a schematic pose preview, and JSON/text production-brief export. It links to Character Library, Script Room, and Quality Control Studio. Project data is stored in the current browser's localStorage; export backups before clearing browser/site data.

The pose preview is a planning sketch, not the official Bang Stick character asset. This milestone does not yet provide character rigging, keyframe interpolation, compositing, or automatic MP4 rendering. Those require a validated character rig and an animation/render engine integration. No model API, paid generation, upload, or publishing is triggered.


## Keyframe & Motion Lab milestone

A local browser-based Keyframe & Motion Lab is available at `/animation-studio/keyframes`, linked from Animation Production Studio. It supports six-joint pose editing, a time scrubber, playback, adding/updating/removing keyframes, smoothstep interpolation between poses, a visual keyframe timeline, and JSON export. It uses a schematic proxy rig strictly for motion-system testing; it is not the official Bang Stick asset and does not create a final MP4. The next integration step is a separately validated 2D/3D character rig based on the user's official references, followed by a render-engine connection.


## Official 2D Rigging Setup milestone

A new route `/animation-studio/rigging` allows the user to select their official 2D character image, mark 13 anatomical joint landmarks, inspect the connected bone guide, and save/export a rig blueprint locally in IndexedDB/JSON. The original reference image is stored unchanged; no generated substitute is used. This is a landmark-and-bone blueprint only: mesh segmentation, skinning, deformation, inverse kinematics, and MP4 rendering are not implemented yet. The saved blueprint is a prerequisite for validating a deformation rig against the exact official character art.


## Manual 2D Mesh Segmentation milestone

Added `/animation-studio/rigging/mesh`. The user can upload a single-pose 2D character asset, manually outline up to ten body regions as polygons, undo points, save the source image and polygon metadata in browser IndexedDB, and export a JSON blueprint. The UI explicitly distinguishes this annotation blueprint from actual image-layer extraction, mesh deformation, skinning, inverse kinematics, and MP4 rendering, which are not implemented yet. Multi-pose reference sheets should first be cropped to one full-body pose to avoid overlapping character boundaries.


## Transparent Layer Extraction milestone

Added `/animation-studio/rigging/extract`. It reads a saved manual mesh blueprint from browser IndexedDB, clips the source image to each polygon using Canvas 2D, creates separate transparent PNG blobs, stores them with the blueprint, previews the layers, and supports individual or sequential downloads. The original source image remains unchanged.

This is alpha-cutout extraction only. It does not infer anatomy, reconstruct hidden pixels behind overlapping limbs, inpaint missing regions, create deformation meshes, or implement skinning/IK. A single isolated pose with carefully outlined regions is required; all outputs need visual inspection before rigging.


## 2D Skeletal Motion / Skinning milestone

Added `/animation-studio/rigging/skinning`. It loads a saved 2D joint rig and extracted cutout layers from browser IndexedDB, verifies matching source dimensions, previews the original transparent PNG parts in source-image coordinates, and provides interactive wrist/ankle targets. A two-bone inverse-kinematics solver computes elbow and knee positions; the cutout segments are translated/rotated around their pivots. Pose settings can be exported as JSON.

The mesh segmentation schema now requests 14 regions: head, torso, upper/lower arms, gloves, upper/lower legs, and shoes. Existing 10-region blueprints remain stored but do not satisfy the new IK editor. Re-segment and re-extract one isolated neutral pose for the full workflow. Extraction metadata now retains each layer's source-image left/top coordinates and original dimensions for correct pivot placement.

This milestone is rigid cutout articulation with two-bone IK, not elastic mesh skinning. It does not reconstruct hidden pixels, weight-paint vertices, interpolate motion keyframes, or render MP4. Full Next.js build, Android browser touch test, and visual validation have not yet been run.


## Audio Room milestone

A browser-native Audio Room is available at `/audio-room` and linked from the studio header. It converts typed Indonesian narration text into live spoken playback using the device/browser Speech Synthesis voices, with voice selection, rate, pitch, volume, local draft autosave, copy, and TXT export. It makes no API calls and incurs no model credits. This is a free TTS preview, not a downloadable audio-file generator: standard browser Speech Synthesis does not expose the synthesized output as an MP3/WAV blob. Voice availability and quality depend on the Android/browser TTS voices installed on the device. A later MP3/WAV export milestone needs a genuinely local TTS runtime or an explicitly approved provider integration; no paid provider is enabled by this milestone.

## Procedural 2D motion preset milestone

The Skinning & IK page now includes browser-driven procedural presets for idle, walk, run, jump, and point. Presets animate normalized wrist/ankle targets over time and update head/torso rotation while the two-bone IK solver calculates elbow/knee positions. Selecting the active preset again stops it; resetting a pose also stops playback.

These are motion-blockout presets for validating a rig, not final animator-quality locomotion. Foot contact, balance/weight shifts, overlap cleanup, and authored timing curves still require refinement. The presets operate on the isolated cutout layers and do not yet feed the separate Keyframe Lab timeline or MP4 renderer.

## Unified 2D IK Animation Timeline milestone

The Skinning & IK workspace now includes a timeline that records actual rig controls (normalized wrist and ankle targets, head rotation, and torso rotation), updates a keyframe at the same time position, selects/removes saved keys, scrubs the playhead, and plays smoothstep-interpolated motion. It exports a versioned `bang-stick-ik-animation.json` document containing the rig/mesh IDs, normalized coordinate convention, duration, interpolation mode, and keyframes.

This timeline drives the cutout rig directly and is distinct from the earlier six-angle proxy Keyframe Lab. The exported JSON is a portable animation specification, not a video file. MP4/WebM rendering, audio mixing, camera tracks, and end-to-end visual validation are not implemented in this milestone.

## Neural Indonesian TTS evaluation milestone

Audio Room now includes an embedded link/panel for the official ArboTTS browser demo as a temporary neural-voice evaluation path. The upstream demo describes client-side Indonesian/English synthesis using a compact ONNX model, with no API key or server-side inference. The panel is an external site embedded in the Audio Room, not copied or bundled source code; it may need the “Buka demo resmi” fallback if the upstream host disallows framing. Users can copy the script from Audio Room and paste it into the demo.

This does not yet constitute a native Bang Stick TTS engine or a verified MP3/WAV export workflow. The ArboTTS demo repository does not currently expose a clear source-code license, so its source is not copied into this repository. Further native integration must use independently licensed runtime/model assets and include a proper Indonesian phonemizer. The separate Piper Indonesian Q8 model is a possible candidate, but its inference path also depends on eSpeak NG phonemization; licensing and browser packaging must be handled explicitly before bundling.
