# Arcula brand

Arcula is Latin for "little chest", the household's money box. The mark is that chest: a flat
lid that overhangs the box, with the lock on a hasp across the seam, where a real chest keeps it.
The brand is ink and one ultramarine accent on warm paper. It never uses the green and red of
money for itself.

Decided 2026-12-21 after two rounds of critique (the design board is private to the owner). The
fork's first identity, an emerald coin with a rising line and a gold-coin mascot, came from the
hosted app it was forked from and is retired.

## The mark

One geometry, in `apps/web/src/lib/brand/mark.ts`, feeds the logo component, the favicons, the
iOS icon, the PWA icons and the PDF report. Do not redraw it anywhere else.

| Rendered size | Drawing |
|---|---|
| 40 px and up | Full drawing, 48-unit grid, rounded corners |
| 32 to 39 px | 32 px pixel drawing at 1×, centred |
| 24 to 31 px | 24 px pixel drawing at 1×, centred |
| 16 to 23 px | 16 px pixel drawing at 1×, centred |
| under 16 px | 16 px drawing, shrunk (avoid) |

- **Pixel drawings** sit on whole pixels (`shape-rendering: crispEdges`). Show them only at a
  whole-number scale: scaled by 0.83, their pixels break apart.
- **The hasp gap** is a cut-out (an SVG mask), not painted. It keeps the hasp readable on any
  colour, and it makes the one-colour mark work: give the hasp the body's colour.
- **Open lid:** `open` raises the lid (3 units at 48, 2 px at 32, 1 px below). The assistant uses
  it while it thinks.

### Colour versions

| Version | Chest | Hasp | Use |
|---|---|---|---|
| On light | ink `#15171C` | ultramarine `#2D3AAE` | app light theme, README light, print |
| On dark | paper `#F7F6F3` | light ultramarine `#9AA3FF` | app dark theme, README dark |
| Tile | paper on an ink square | `#9AA3FF` | every app icon and favicon |
| One colour | any single colour | the same colour | Android themed icons, stamps, embossing |

The app's `LogoMark` takes the text colour for the chest and `--brand-hasp` for the hasp, so it
follows the theme on its own.

### Lockup

Mark, then "Arcula" in Manrope ExtraBold, −3.5% tracking. The chest is about 1.2× the cap height
of the wordmark. Clear space: the hasp's width on every side. Minimum: a 16 px mark, a 24 px
lockup. The README uses the PNG lockups in `docs/brand/` inside `<picture>`, because GitHub
cannot load the web font.

### Don't

- Don't put the mark in a circle, badge or shield, except the assistant avatar (an ink disc).
- Don't recolour the hasp green, red, gold or amber: those colours mean money and caution.
- Don't add a face, eyes or a mascot to the chest.
- Don't scale a pixel drawing by a fraction, or draw the mark on a busy photo without a tile.
- Don't use emerald: it belonged to the retired identity.

## Colour tokens

The source of truth is `apps/web/src/styles/globals.css`. Every text pair passes 4.5:1.

| Token | Light | Dark | Role |
|---|---|---|---|
| `foreground` / ink | `#15171C` | `#F7F6F3` | text, primary buttons |
| `background` / paper | `#F7F6F3` | `#15171C` | page ground |
| `card` | `#FFFFFF` | `#1E2128` | surfaces |
| `muted-foreground` | `#5B5F69` | `#A3A7B0` | secondary text |
| `ring`, `accent-foreground`, `--brand-hasp` | `#2D3AAE` | `#9AA3FF` / `#C3C8FF` | links, focus, active nav, the hasp |
| `positive` | `#117A46` | `#5FE0A3` | income and gains, always with "+" |
| `negative` | `#8A1C16` | `#F26B61` | a real problem or a loss: overdue, over budget, below zero |
| `warning` | `#6B3A00` | `#F2B35B` | caution, due soon |
| `destructive` | `#B3261E` | `#F26B61` | errors and destructive actions |
| `series-income` | = `positive` | = `positive` | income in charts, bars and lists |
| `series-expense` | `#4A4E58` | `#A3A7B0` | spending in charts and bars, committed money included |
| `series-investment` | `#7486A8` | `#6A7B9F` | money invested or set aside, in charts and bars |

- **Ordinary spending is ink with a minus sign, not red.** Red is kept for something actually
  wrong, so people keep noticing it.
- **Money colours never carry meaning alone:** every amount has a sign or a label. Positive and
  negative differ by at least 15 L* in each theme, so they stay apart with colour blindness.
- **On the dashboard, a bar's colour says what the money is, not how the month is going.**
  Status goes on the figures beside it; in the bar, only the part past a limit is `negative`.
  The one exception is the "Still available to spend" bar, which follows the figure above it.
- **Ultramarine is never used for money.**

### Money palettes

A user can swap the three `series-*` colours in Settings → Appearance. Nothing else changes:
actions, links and the logo keep the brand, and `positive`, `negative` and `warning` keep their
meaning. The values above are the default, **Arcula**.

| Palette | Theme | Income | Expenses | Investments | For |
|---|---|---|---|---|---|
| **Vivid** | Light | = `positive` | `#2389E2` | `#8B3C98` | a hue for each kind of money |
| | Dark | = `positive` | `#3986E4` | `#AF5DA5` | |
| **High distinction** | Light | `#0B70A5` | `#C8741D` | `#3C434D` | colour blindness |
| | Dark | `#0AA0D2` | `#9C681A` | `#C7CBD1` | |

A new palette needs, in both themes: 3:1 for every colour on the card and on `muted`, 4.5:1 for
income as text, OKLab ΔE of 10 or more between every pair under simulated colour blindness, and
clear distance from `negative`, `warning` and ultramarine. There is no free colour picker because
a picked colour can't promise any of that.

## Type

Manrope for everything: interface, numbers (tabular figures for amounts) and the wordmark. Weights
400, 600 and 800. Code and commands use the system monospace.

## Assets

| File | What |
|---|---|
| `apps/web/src/app/icon.tsx` | favicons, 16 and 32 px PNG, from the pixel drawings |
| `apps/web/src/app/apple-icon.tsx` | iOS home screen, 180 px, full bleed |
| `apps/web/src/app/pwa-icon/[size]` | PWA 192 and 512 (`any` and `maskable`), and `monochrome` |
| `docs/brand/arcula-lockup-light.png`, `-dark.png` | README header |
| `docs/brand/arcula-social-preview.png` | GitHub social preview, 1280×640 (set it in the repository settings) |
