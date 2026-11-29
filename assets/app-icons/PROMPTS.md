# Prompts for the app icons

Five icons in one style, for the tiles of the app menu and for the dock. Each prompt is the shared style
followed by the motif of one icon. Generate each as its own image and save it under the name given.

| Icon | File | Shown |
|---|---|---|
| Apps | `web/static/img/icons/apps.png` (aios) | dock |
| Agent | `web/static/img/icons/agent.png` (aios) | dock |
| Inbox | `web/static/img/icons/inbox.png` (aios) | app menu, dock |
| Settings | `web/static/img/icons/settings.png` (aios) | app menu, dock |
| CRM | `web/static/img/icon.png` (crm skill) | app menu, dock, settings |

## Shared style

Put this before every motif, word for word, so the five match:

```
An iOS app icon, 1024 by 1024 pixels, square. The colour fills the whole square edge to edge: no rounded
corners, no border, no drop shadow around it, no transparent area. The app will round the corners itself.

One single motif, centred, taking up about 55 percent of the width. The motif is pure white, solid and
slightly rounded, like a filled SF Symbol, with a very soft inner shading that gives it a little depth.
It casts a faint, soft shadow straight down onto the ground.

The ground is a smooth vertical gradient, lighter at the top and deeper at the bottom, with a gentle
highlight near the top edge as if lit from above. Clean, calm and modern. No text, no letters, no
numbers, no extra shapes, no pattern, no photograph, no second object.
```

## Motifs

### Apps (`apps.png`)

```
Ground: graphite grey, from #6E6E78 at the top to #2C2C33 at the bottom.
Motif: a grid of four rounded squares, two by two, with even gaps between them.
```

### Agent (`agent.png`)

```
Ground: blue, from #3BA4FF at the top to #0052CC at the bottom.
Motif: a rounded speech bubble with a small tail at the lower left, and inside it one four-pointed
sparkle, cut out so the blue ground shows through.
```

### Inbox (`inbox.png`)

```
Ground: red, from #FF6A5E at the top to #D92B21 at the bottom.
Motif: an open letter tray seen from the front, a shallow box with a rounded notch in the middle of its
front edge.
```

### Settings (`settings.png`)

```
Ground: neutral grey, from #A4A4AC at the top to #6A6A72 at the bottom.
Motif: a gear wheel with eight short, rounded teeth and a round hole in its centre.
```

### CRM (`icon.png`, in the crm skill)

```
Ground: blue-green, from #2FC7B5 at the top to #0B7F8C at the bottom.
Motif: the head and shoulders of two people side by side, the one in front slightly larger and
overlapping the one behind, both as simple rounded silhouettes.
```

The five pictures in the skills were made from these prompts on 2026-11-29 with the image generation of Codex.

The icon of the workspace itself is drawn, not generated: `aios.svg` here, the grid of apps with a sparkle as
its fourth tile on indigo. It is what a phone or a computer shows once the workspace is installed as an app.
After a change: `for s in 180 192 512; do rsvg-convert -w $s -h $s assets/app-icons/aios.svg -o web/static/img/app-$s.png; done`

## After generating

- Check all five side by side at 60 pixels: same motif size, same weight, same light. Regenerate the one
  that stands out rather than accepting it.
- Scale each to 256 by 256 pixels before it goes into the skill (`sips -Z 256 file.png`): the tiles are at
  most 72 points wide, and the files stay small.
- A further app gets its own ground colour and one motif in the same words: add a section here, and name
  the file in the skill's `app.json` under `"image"`.
