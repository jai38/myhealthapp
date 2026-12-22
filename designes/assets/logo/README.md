# Ayoreni logo files

The final logo is the blue **A** crossed by a green heartbeat line that runs into a ring. `ayoreni-logo-final*.png` is the original 3D render, kept for reference. Everything else here is a flat redraw of it made from clean geometry (strokes with round caps), so it stays sharp at any size.

## Colours
| Part | Colour |
|---|---|
| A | `#0A63E8` |
| Heartbeat line and ring | `#14C79A` |
| Wordmark on light | `#0F172A` |
| Wordmark on dark | `#F7FAFF` |

## Files
| File | Use |
|---|---|
| `ayoreni-mark.svg` | Full-colour mark: in-app header, sign-in screen, anywhere the mark sits on the app background (light or dark). |
| `ayoreni-mark-white.svg` | White mark on a colour or photo, 48 px and up. |
| `ayoreni-mark-white-small.svg` | White mark with thicker lines and wider gaps, for 16–40 px (Android notification icon). |
| `ayoreni-mark-mono.svg` | One-colour dark mark (print, fax cover, single-colour uses). |
| `ayoreni-lockup.svg` / `ayoreni-lockup-dark.svg` | Mark + "AYORENI" wordmark, as used in the boards' headers. Wordmark: **Plus Jakarta Sans Bold (700)**, capitals, letter-spacing 0.22 em, converted to outlines (no font needed). Use `-dark` on dark backgrounds. |
| `png/app-icon-1024.png` | App icon, 1024 × 1024, mark on white `#FFFFFF`, no transparency, no rounded corners (iOS and the store add them). Expo `icon`. |
| `png/android-adaptive-foreground.png` | Android adaptive icon foreground, 1024 × 1024, transparent. The mark is 520 px wide, so it stays inside the 66 dp safe circle (of 108 dp). Background colour: **`#FFFFFF`**. Expo `android.adaptiveIcon.foregroundImage` + `backgroundColor`. |
| `png/android-adaptive-monochrome.png` | Android 13+ themed icon (one colour, transparent). Expo `android.adaptiveIcon.monochromeImage`. |
| `png/notification-icon-{mdpi…xxxhdpi}.png` | Android notification small icon: white on transparent, 24 / 36 / 48 / 72 / 96 px (24 dp with 1 dp padding). Expo `expo-notifications` plugin `icon` takes the xxxhdpi file; set `color` to `#0A63E8`. |
| `png/splash-icon.png` | Splash image, 1024 × 1024, transparent, mark fills the width. |

## Splash
- Background: light **`#F7FAFC`** (the app background); dark **`#07111F`**.
- Mark width: **200 pt** (Expo `expo-splash-screen` `imageWidth: 200`, `resizeMode: "contain"`), centred, full colour on both.
- No wordmark on the splash.

## Do not
- Don't use the old infinity mark (`design/assets/logo/ayoreni-mark.svg` in the app repo) anywhere.
- Don't recolour the A and the line the same colour, except in the one-colour files.
- Don't use `ayoreni-mark.svg` below 40 px wide: the gap in the A closes. Use `ayoreni-mark-white-small.svg`, or the lockup with the mark at 30 px or more.

## Rebuilding
`build/geo.py` holds the geometry; `build/build.py <out dir>` writes the SVGs and the PNG sources; `node build/png.js <src dir> <png dir>` renders the PNGs with Playwright. The wordmark outlines come from `@fontsource/plus-jakarta-sans` 5.0.20 (`latin-700-normal.woff`, SIL Open Font Licence).
