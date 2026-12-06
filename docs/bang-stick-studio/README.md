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
- **Edit & Review:** timeline, pacing, audio levels, captions, export checks, and final approval gate.
- **Production Agents:** scriptwriter, researcher, art director, animator, editor, and quality reviewer.
- **Workflow Board:** visible task states and human approval checkpoints.

## Cost and execution policy

The upstream project includes cloud-model integrations. Open-source application code does not make those model endpoints free. Each generation workflow must identify whether it uses a free local runtime, a free-tier service, or a paid API. Paid routes must be opt-in and must show the expected credit or cost impact before execution.

The web app and mobile browser do not automatically provide local GPU inference. Local model execution may require the desktop application, compatible hardware, large model downloads, and substantial RAM/VRAM. Do not promise free high-quality video generation on a phone.

## Delivery phases

1. **Foundation and branding:** app metadata and this project specification.
2. **Character library:** upload and reuse approved Bang Stick reference assets without changing their design.
3. **Shorts production workflow:** script → scenes → assets → animation → edit → review.
4. **Quality controls:** aspect ratio, frame rate, resolution, character consistency, audio levels, and export validation.
5. **Agent orchestration:** connect production roles with checkpoints and transparent task status.
6. **Deployment:** configure a free hosting path where feasible, with clear limits for build minutes, storage, bandwidth, and model costs.

## Approval gates

- No paid API usage without permission.
- No automatic upload or publication.
- No merge of a proposed change into the default branch until the user has reviewed it.
- Keep experimental changes on a separate feature branch and provide a reviewable pull request.
