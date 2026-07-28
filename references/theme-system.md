# Theme system

Color and visual style are independent:

```json
{
  "visualTheme": "editorial",
  "colorScheme": "violet-night",
  "customTokens": {}
}
```

## Built-in visual themes

- `editorial`: spacious magazine layout, serif accents, soft cards, generous rhythm.
- `tech-grid`: compact grid, square geometry, monospaced display treatment, visible background grid.
- `cinematic`: image-forward layout, larger cards, stronger gradients, softer edges.

Visual themes live in `themes/visual/*.json`.

## Built-in color schemes

- `violet-night`: near-black, white, vivid violet.
- `cyan-noir`: near-black, ice white, electric cyan.
- `ember-black`: charcoal, warm white, orange-red.
- `feishu-blue`: navy-black, white, Feishu-inspired blue.
- `paper-red`: warm paper, ink text, editorial red.

Color schemes live in `themes/colors/*.json`.

Any visual theme can be combined with any color scheme.

## Temporary overrides

Build another combination without modifying `site.config.json`:

```bash
node <skill-dir>/scripts/build.mjs \
  --project <project> \
  --visual cinematic \
  --colors cyan-noir
```

## Custom tokens

Use `customTokens` for project-specific changes:

```json
{
  "visualTheme": "editorial",
  "colorScheme": "violet-night",
  "customTokens": {
    "accent": "#65FFB7",
    "max-width": "1320px",
    "card-radius": "8px"
  }
}
```

Token keys omit the CSS `--` prefix.

Common color tokens:

- `void`
- `surface`
- `paper`
- `soft`
- `muted`
- `accent`
- `accent-soft`
- `hairline`
- `hairline-soft`
- `hero-overlay`

Common visual tokens:

- `font-body`
- `font-display`
- `font-mono`
- `max-width`
- `gutter`
- `section-space`
- `card-radius`
- `small-radius`
- `card-padding`
- `grid-opacity`
- `image-radius`

## Add a preset

1. Copy an existing JSON file in the appropriate theme folder.
2. Rename it using lowercase letters, digits, and hyphens.
3. Change token values without deleting required tokens.
4. Set the new name in `site.config.json`.
5. Run a validate-only build, then inspect desktop and mobile output.

Do not encode page content inside a theme file.
