---
name: change-theme
description: Change a PogoCart store's look: brand colours, font, corner roundness, light or dark mode, or a described style such as 'make it luxury, dark green and gold'.
---

# Change the look

Two colours drive the whole store. Text colours, tints and hover states are worked out from them and stay readable.

1. Turn the request into settings. If it's vague, pick one clear direction and say what you chose.

| Setting | Values | Effect |
|---|---|---|
| `primary` | `#RRGGBB` | Home page banner, buttons, selected items |
| `accent` | `#RRGGBB` | Home page button, sale labels, cart count. Should stand out against `primary` |
| `font` | `bricolage` bold and friendly, `figtree` clean, `fraunces` classic serif, `geist` technical | Headings and text |
| `radius` | 0 to 32 | 0 sharp and formal, 14 friendly, 24+ playful |
| `mode` | `light`, `dark`, `system` | Background |

2. Apply it: `npm run pogo -- theme --primary "#0B3D2E" --accent "#D4AF37" --font fraunces --radius 2`
3. Look at the home, product and checkout pages, on a phone-sized screen too.

For anything beyond these settings:
- Another font: install its `@fontsource-variable/*` package, import it in `apps/store/src/app/layout.tsx`, and add it to `FONTS` in `packages/core/src/config.ts` and `FONT_STACKS` in `packages/core/src/theme.ts`. Run `npm run db:generate` to refresh the config schema.
- Layout: edit the pages in `apps/store/src/app/(shop)` and the components in `apps/store/src/components`.
- Movement: the "hop" animations are in `apps/store/src/app/globals.css`. Keep the reduced-motion rule.
