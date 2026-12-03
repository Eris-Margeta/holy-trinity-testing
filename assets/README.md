# Assets

| File | Use |
|---|---|
| `hero.svg` | README banner (1200x420). Carries its own dark background, so it reads on GitHub's light and dark themes. |
| `social-preview.svg` | Source of the repository's social preview card (1280x640). |
| `social-preview.png` | Rendered from `social-preview.svg` with headless Chromium 131. Upload under Settings → General → Social preview. |

To re-render the PNG after editing the SVG, open it in a 1280x640 headless
browser window and take a screenshot, for example:

```sh
chromium --headless --hide-scrollbars --window-size=1280,640 \
  --screenshot=assets/social-preview.png assets/social-preview.svg
```

`rsvg-convert -w 1280 -h 640 assets/social-preview.svg -o assets/social-preview.png`
works as well where librsvg is installed.
