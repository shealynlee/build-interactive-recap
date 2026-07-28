# Content schema

Edit `content.json`; do not edit generated HTML for routine changes.

## Top-level fields

```json
{
  "meta": {
    "title": "Browser and sharing title",
    "description": "Search and sharing description",
    "lang": "zh-CN",
    "footer": "Footer text"
  },
  "nav": {
    "brand": "Short brand label",
    "logo": "assets/logo.svg",
    "links": [{ "label": "查看回放", "url": "https://..." }]
  },
  "hero": {
    "kicker": "Event · City · Date",
    "titleLines": [
      { "text": "A complete line", "emphasis": "optional phrase" },
      { "text": "Another line", "accent": "optional phrase" }
    ],
    "subtitle": "One concise supporting paragraph",
    "image": "assets/hero.jpg",
    "badge": "assets/badge.svg"
  },
  "metrics": [
    { "value": "628", "label": "位参与者", "note": "optional" }
  ],
  "sections": [],
  "finalCta": {
    "eyebrow": "下一站",
    "title": "Closing statement",
    "body": "Closing paragraph",
    "image": "assets/final.jpg",
    "links": [{ "label": "立即报名", "url": "https://...", "primary": true }]
  }
}
```

`hero.titleLines` accepts plain strings or objects. In object form, `emphasis` renders bold and `accent` renders with the active accent treatment.

## Common section fields

Every section supports:

```json
{
  "id": "unique-anchor",
  "type": "quotes",
  "number": "01",
  "label": "他们自己说",
  "title": "One takeaway",
  "lede": "Short explanation",
  "items": []
}
```

Use lowercase ASCII IDs with hyphens. Section order in the array is page order.

## Section types

### `quotes`

```json
{
  "type": "quotes",
  "items": [
    {
      "quote": "Original quote",
      "attribution": "Name · Platform",
      "url": "https://source"
    }
  ]
}
```

### `video`

```json
{
  "type": "video",
  "media": {
    "src": "assets/film.mp4",
    "poster": "assets/poster.jpg",
    "caption": "Caption"
  },
  "links": [{ "label": "查看完整视频", "url": "https://..." }]
}
```

### `comparison`

```json
{
  "type": "comparison",
  "leftLabel": "上一期",
  "rightLabel": "本期",
  "items": [
    {
      "label": "到场人数",
      "left": { "value": 297, "note": "杭州" },
      "right": { "value": 628, "note": "北京" }
    }
  ]
}
```

Numeric values determine bar length. Add `display` inside either side when the displayed value needs units or formatting.

### `stats`

```json
{
  "type": "stats",
  "groups": [
    {
      "title": "他们是谁",
      "items": [
        { "label": "企业 AI 推行者", "value": "257", "note": "optional" }
      ]
    }
  ],
  "chips": ["制造", "教育", "金融"]
}
```

### `speakers`

```json
{
  "type": "speakers",
  "items": [
    {
      "name": "Speaker",
      "role": "Role",
      "topic": "Talk title",
      "quote": "Key quote",
      "image": "assets/speaker.jpg",
      "liveImage": "assets/speaker-live.jpg",
      "links": [{ "label": "看回放", "url": "https://..." }]
    }
  ]
}
```

### `works`

```json
{
  "type": "works",
  "featured": [
    { "award": "Award", "name": "Project", "url": "https://..." }
  ],
  "items": [
    { "name": "Project", "category": "Category", "url": "https://..." }
  ]
}
```

Omit `url` to render an unavailable item without a link.

### `gallery`

```json
{
  "type": "gallery",
  "items": [
    { "image": "assets/photo.jpg", "caption": "Caption", "alt": "Accessible description" }
  ]
}
```

### `story`

```json
{
  "type": "story",
  "paragraphs": ["Paragraph one.", "Paragraph two."],
  "highlights": [
    { "value": "860", "label": "群消息" }
  ]
}
```

## Links and assets

- Use `https://` URLs for external links.
- Use `assets/<filename>` for project-local media.
- Local assets are copied to `dist/assets/`.
- Below-fold images receive lazy loading automatically.
- Keep alt text descriptive and factual.
