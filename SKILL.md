---
name: build-interactive-recap
description: Build, revise, validate, and publish editable long-scroll HTML recap pages, event reports, annual reports, launch recaps, case-study microsites, and interactive editorial stories. Use when the user wants a responsive web report instead of slides, wants content editable separately from layout, wants switchable color schemes or visual themes, or references the 飞书 AI 绝活大会 / Solution Suite HTML Box style.
---

# Build Interactive Recap

Create responsive static HTML stories whose content, color scheme, and visual theme remain independently editable.

## Workflow

1. Gather the title, narrative, metrics, quotes, media, links, and CTA. Do not invent factual numbers, quotes, people, or URLs.
2. Scaffold a standalone project:

   ```bash
   node <skill-dir>/scripts/scaffold.mjs <output-directory>
   ```

3. Edit only `content.json` for routine content changes. Read [content-schema.md](references/content-schema.md) when adding or restructuring sections.
4. Edit `site.config.json` to select `visualTheme` and `colorScheme`. Read [theme-system.md](references/theme-system.md) when choosing, customizing, or adding themes.
5. Put local images and videos under `assets/` and reference them as `assets/<filename>`.
6. Validate and build:

   ```bash
   node <skill-dir>/scripts/build.mjs --project <output-directory> --validate-only
   node <skill-dir>/scripts/build.mjs --project <output-directory>
   ```

   Use `--visual <name>` or `--colors <name>` for a temporary build override without editing configuration.
7. Inspect `dist/index.html` in a browser at desktop and mobile widths. Verify overflow, contrast, animation, local assets, external links, and section order.
8. When the user asks for a shareable Solution Suite/妙搭 link, use the `lark-apps` skill and its HTML publish path with the built `dist/` directory. When they prefer OpenAI Sites, use the Sites building and hosting skills.

## Editing contract

- Keep user content in `content.json`.
- Keep palette choice and visual style in `site.config.json`.
- Keep reusable layout in `template/`.
- Keep local media in `assets/`.
- Treat `dist/` as generated output; rebuild it instead of hand-editing it.
- Preserve unknown content fields when revising the JSON.
- Never overwrite a non-empty project directory during scaffolding.

## Narrative rules

- Lead with one memorable claim, then support it with metrics, authentic quotes, imagery, artifacts, and a CTA.
- Give each section one job and one primary takeaway.
- Prefer short cards and scannable evidence over long undifferentiated prose.
- Link claims to original materials when URLs are available.
- Use real event photography when available; do not fabricate documentary evidence.

## Quality gate

- Require a meaningful page title, hero, metric list, and at least one section.
- Keep section IDs unique.
- Ensure local asset paths exist before building.
- Keep important navigation and CTA labels understandable without visual context.
- Preserve `prefers-reduced-motion` behavior.
- Use lazy loading below the fold.
- Avoid embedding credentials, private identifiers, unpublished participant data, or tracking secrets.

## Bundled resources

- `scripts/scaffold.mjs`: create a standalone editable project.
- `scripts/build.mjs`: validate, render, copy assets, and generate `dist/`.
- `assets/starter/`: template, starter content, theme presets, and placeholder media.
- `references/content-schema.md`: supported content fields and section types.
- `references/theme-system.md`: independent color and visual theme system.
