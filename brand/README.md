# Aaspaas · आस-पास

The active identity is the purple connected “aa” wordmark with a small orange inset. The interface uses a warm neutral palette.

- `purple/aaspaas-wordmark.png`: transparent full-resolution wordmark.
- `purple/aaspaas-icon.png`: transparent rounded-square app icon.
- The app consumes a lossless WebP copy of the wordmark and a PNG favicon.
- Dark mode renders the same transparent wordmark in warm off-white (`#FAF9F6`), preserving the original orange accent through an inline SVG colour filter in `AppLogo`. It has no light background tile; the light-mode asset stays purple.

## Palette

| Role | Color |
| --- | --- |
| Logo purple | `#43204F` |
| Logo orange accent | `#FF824D` |
| Page background | `#FAF9F6` |
| Primary text | `#292B2A` |
| Secondary text | `#686B68` |
| UI action plum | `#66516F` |
| Borders | `#E7E5E0` |
| Selected state / own messages | `#EEEAF0` |

Use purple sparingly in the interface. Community actions have neutral outlined buttons. Headings remain charcoal. Dark mode uses neutral charcoal surfaces and muted plum highlights.

These are generated raster assets, not outlined vector masters. Keep the originals when preparing smaller exports; a vector master remains a separate production task. Availability of domains, social handles and trademarks has not been established by the artwork.

Generated with built-in imagegen, based on the approved review board in `../design/reference/aaspaas-purple-logo-approved.png`. Asset prompt notes are in `generation-notes.json`. Previous orange assets are preserved in `../archive/branding-orange/` and older Kithro assets in `../archive/branding-kithro/`.
