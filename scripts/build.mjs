#!/usr/bin/env node

import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const KNOWN_TYPES = new Set([
  "quotes",
  "video",
  "comparison",
  "stats",
  "speakers",
  "works",
  "gallery",
  "story"
]);

function parseArgs(argv) {
  const options = { project: null, out: "dist", visual: null, colors: null, validateOnly: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--validate-only") options.validateOnly = true;
    else if (["--project", "--out", "--visual", "--colors"].includes(arg)) {
      if (!argv[i + 1]) throw new Error(`Missing value after ${arg}`);
      options[arg.slice(2).replace("project", "project")] = argv[++i];
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!options.project) throw new Error("Missing required --project <directory>");
  return options;
}

const escapeHtml = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

function safeUrl(value = "") {
  const url = String(value).trim();
  if (!url) return "";
  if (/^(https?:\/\/|mailto:|tel:|#|assets\/)/i.test(url)) return url;
  return "";
}

function externalAttrs(url) {
  return /^https?:\/\//i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : "";
}

function renderLinks(links = [], className = "link-row") {
  if (!Array.isArray(links) || links.length === 0) return "";
  return `<div class="${className}">${links
    .map((link) => {
      const url = safeUrl(link.url);
      if (!url) return "";
      const classes = `text-link${link.primary ? " primary" : ""}`;
      return `<a class="${classes}" href="${escapeHtml(url)}"${externalAttrs(url)}>${escapeHtml(link.label || "了解更多")} <span aria-hidden="true">↗</span></a>`;
    })
    .join("")}</div>`;
}

function decorateLine(line) {
  if (typeof line === "string") return escapeHtml(line);
  const text = String(line?.text || "");
  let marker = "";
  let className = "";
  if (line?.emphasis && text.includes(line.emphasis)) {
    marker = String(line.emphasis);
    className = "hero-emphasis";
  } else if (line?.accent && text.includes(line.accent)) {
    marker = String(line.accent);
    className = "hero-accent";
  }
  if (!marker) return escapeHtml(text);
  const index = text.indexOf(marker);
  return `${escapeHtml(text.slice(0, index))}<span class="${className}">${escapeHtml(marker)}</span>${escapeHtml(text.slice(index + marker.length))}`;
}

function sectionHeader(section) {
  const marker = [section.number, section.label].filter(Boolean).join(" / ");
  return `<header class="section-head reveal">
    ${marker ? `<p class="section-kicker">${escapeHtml(marker)}</p>` : ""}
    <h2>${escapeHtml(section.title || "")}</h2>
    ${section.lede ? `<p class="section-lede">${escapeHtml(section.lede)}</p>` : ""}
  </header>`;
}

function renderQuotes(section) {
  return `<div class="quote-grid">${(section.items || [])
    .map((item, index) => {
      const inner = `<blockquote>“${escapeHtml(item.quote || "")}”</blockquote>
        <p>${escapeHtml(item.attribution || "")}</p>
        ${item.url ? '<span class="card-arrow" aria-hidden="true">↗</span>' : ""}`;
      const url = safeUrl(item.url);
      return url
        ? `<a class="quote-card reveal delay-${index % 4}" href="${escapeHtml(url)}"${externalAttrs(url)}>${inner}</a>`
        : `<article class="quote-card reveal delay-${index % 4}">${inner}</article>`;
    })
    .join("")}</div>`;
}

function renderVideo(section) {
  const media = section.media || {};
  const src = safeUrl(media.src);
  const poster = safeUrl(media.poster);
  return `<div class="video-feature reveal">
    ${
      src
        ? `<video controls preload="metadata"${poster ? ` poster="${escapeHtml(poster)}"` : ""}>
            <source src="${escapeHtml(src)}">
          </video>`
        : '<div class="media-placeholder">添加视频地址</div>'
    }
    ${media.caption ? `<p class="media-caption">${escapeHtml(media.caption)}</p>` : ""}
  </div>${renderLinks(section.links)}`;
}

function numericValue(side) {
  const value = Number(side?.value);
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function renderComparison(section) {
  const items = section.items || [];
  const max = Math.max(1, ...items.flatMap((item) => [numericValue(item.left), numericValue(item.right)]));
  return `<div class="comparison">
    <div class="comparison-labels"><span>${escapeHtml(section.leftLabel || "此前")}</span><span>${escapeHtml(section.rightLabel || "现在")}</span></div>
    ${items
      .map((item, index) => {
        const left = item.left || {};
        const right = item.right || {};
        const lw = Math.round((numericValue(left) / max) * 100);
        const rw = Math.round((numericValue(right) / max) * 100);
        return `<article class="comparison-row reveal delay-${index % 4}">
          <h3>${escapeHtml(item.label || "")}</h3>
          <div class="compare-side">
            <div class="compare-track"><span class="compare-fill secondary" style="--bar:${lw}%"></span></div>
            <strong>${escapeHtml(left.display ?? left.value ?? "")}</strong>
            <small>${escapeHtml(left.note || "")}</small>
          </div>
          <div class="compare-side">
            <div class="compare-track"><span class="compare-fill" style="--bar:${rw}%"></span></div>
            <strong>${escapeHtml(right.display ?? right.value ?? "")}</strong>
            <small>${escapeHtml(right.note || "")}</small>
          </div>
        </article>`;
      })
      .join("")}
  </div>`;
}

function renderStats(section) {
  return `<div class="stats-grid">${(section.groups || [])
    .map(
      (group, index) => `<article class="stat-group reveal delay-${index % 4}">
        <h3>${escapeHtml(group.title || "")}</h3>
        <div class="stat-list">${(group.items || [])
          .map(
            (item) => `<div class="stat-row">
              <span>${escapeHtml(item.label || "")}</span>
              <strong>${escapeHtml(item.value ?? "")}</strong>
              ${item.note ? `<small>${escapeHtml(item.note)}</small>` : ""}
            </div>`
          )
          .join("")}</div>
      </article>`
    )
    .join("")}</div>
    ${
      section.chips?.length
        ? `<div class="chip-cloud reveal">${section.chips.map((chip) => `<span>${escapeHtml(chip)}</span>`).join("")}</div>`
        : ""
    }`;
}

function renderSpeakers(section) {
  return `<div class="speaker-grid">${(section.items || [])
    .map((item, index) => {
      const image = safeUrl(item.image);
      const liveImage = safeUrl(item.liveImage);
      return `<article class="speaker-card reveal delay-${index % 3}">
        ${image ? `<img class="speaker-portrait" src="${escapeHtml(image)}" alt="${escapeHtml(item.name || "嘉宾")}" loading="lazy">` : ""}
        <div class="speaker-body">
          <h3>${escapeHtml(item.name || "")}</h3>
          <p class="speaker-role">${escapeHtml(item.role || "")}</p>
          <h4>${escapeHtml(item.topic || "")}</h4>
          ${item.quote ? `<blockquote>“${escapeHtml(item.quote)}”</blockquote>` : ""}
          ${renderLinks(item.links, "speaker-links")}
        </div>
        ${liveImage ? `<figure class="speaker-live"><img src="${escapeHtml(liveImage)}" alt="${escapeHtml(`${item.name || "嘉宾"}现场`)}" loading="lazy"><figcaption>现场</figcaption></figure>` : ""}
      </article>`;
    })
    .join("")}</div>`;
}

function renderWorks(section) {
  const featured = (section.featured || [])
    .map((item, index) => {
      const url = safeUrl(item.url);
      const body = `<span>${escapeHtml(item.award || "")}</span><strong>${escapeHtml(item.name || "")}</strong>${url ? '<b aria-hidden="true">↗</b>' : '<small>暂未开放</small>'}`;
      return url
        ? `<a class="featured-work reveal delay-${index % 3}" href="${escapeHtml(url)}"${externalAttrs(url)}>${body}</a>`
        : `<article class="featured-work unavailable reveal delay-${index % 3}">${body}</article>`;
    })
    .join("");
  const works = (section.items || [])
    .map((item) => {
      const url = safeUrl(item.url);
      const body = `<strong>${escapeHtml(item.name || "")}</strong><span>${escapeHtml(item.category || "")}</span>${url ? '<b aria-hidden="true">↗</b>' : '<small>未开放</small>'}`;
      return url
        ? `<a class="work-card" href="${escapeHtml(url)}"${externalAttrs(url)}>${body}</a>`
        : `<article class="work-card unavailable">${body}</article>`;
    })
    .join("");
  return `${featured ? `<div class="featured-grid">${featured}</div>` : ""}${works ? `<div class="work-grid reveal">${works}</div>` : ""}`;
}

function renderGallery(section) {
  return `<div class="gallery-grid">${(section.items || [])
    .map((item, index) => {
      const image = safeUrl(item.image);
      return `<figure class="gallery-item reveal delay-${index % 4}">
        ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(item.alt || item.caption || "活动照片")}" loading="lazy">` : '<div class="media-placeholder">添加图片</div>'}
        ${item.caption ? `<figcaption>${escapeHtml(item.caption)}</figcaption>` : ""}
      </figure>`;
    })
    .join("")}</div>`;
}

function renderStory(section) {
  return `<div class="story-layout">
    <div class="story-copy reveal">${(section.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("")}</div>
    ${
      section.highlights?.length
        ? `<div class="highlight-grid">${section.highlights
            .map(
              (item, index) => `<article class="highlight reveal delay-${index % 4}">
                <strong>${escapeHtml(item.value ?? "")}</strong><span>${escapeHtml(item.label || "")}</span>
              </article>`
            )
            .join("")}</div>`
        : ""
    }
  </div>`;
}

function renderSection(section) {
  const renderers = {
    quotes: renderQuotes,
    video: renderVideo,
    comparison: renderComparison,
    stats: renderStats,
    speakers: renderSpeakers,
    works: renderWorks,
    gallery: renderGallery,
    story: renderStory
  };
  const renderer = renderers[section.type];
  return `<section id="${escapeHtml(section.id)}"><div class="wrap">${sectionHeader(section)}${renderer(section)}</div></section><hr class="section-rule">`;
}

function renderHero(content) {
  const hero = content.hero || {};
  const image = safeUrl(hero.image);
  const badge = safeUrl(hero.badge);
  const metrics = Array.isArray(content.metrics) ? content.metrics : [];
  const metricMarkup = metrics
    .map(
      (item) => `<span class="ticker-item"><strong>${escapeHtml(item.value ?? "")}</strong> ${escapeHtml(item.label || "")}${item.note ? ` <small>${escapeHtml(item.note)}</small>` : ""}<b aria-hidden="true">⚡</b></span>`
    )
    .join("");
  return `<header class="hero">
    <div class="hero-media">${image ? `<img src="${escapeHtml(image)}" alt="" fetchpriority="high">` : ""}</div>
    <div class="hero-content wrap">
      ${badge ? `<img class="hero-badge reveal" src="${escapeHtml(badge)}" alt="">` : ""}
      ${hero.kicker ? `<p class="hero-kicker reveal delay-1">${escapeHtml(hero.kicker)}</p>` : ""}
      <h1 class="reveal delay-2">${(hero.titleLines || []).map((line) => `<span>${decorateLine(line)}</span>`).join("")}</h1>
      ${hero.subtitle ? `<p class="hero-subtitle reveal delay-3">${escapeHtml(hero.subtitle)}</p>` : ""}
    </div>
    ${metrics.length ? `<div class="ticker reveal delay-4" aria-label="关键数据"><div class="ticker-track">${metricMarkup}${metricMarkup}</div></div>` : ""}
  </header>`;
}

function renderNav(content) {
  const nav = content.nav || {};
  const logo = safeUrl(nav.logo);
  return `<nav class="site-nav"><div class="nav-inner wrap">
    <a class="brand" href="#top">${logo ? `<img src="${escapeHtml(logo)}" alt="">` : ""}<span>${escapeHtml(nav.brand || content.meta?.title || "")}</span></a>
    ${renderLinks(nav.links, "nav-links")}
  </div></nav>`;
}

function renderFinalCta(content) {
  const cta = content.finalCta;
  if (!cta) return "";
  const image = safeUrl(cta.image);
  return `<section class="final-cta${image ? " has-image" : ""}">
    ${image ? `<img src="${escapeHtml(image)}" alt="" loading="lazy">` : ""}
    <div class="wrap final-cta-inner reveal">
      ${cta.eyebrow ? `<p class="section-kicker">${escapeHtml(cta.eyebrow)}</p>` : ""}
      <h2>${escapeHtml(cta.title || "")}</h2>
      ${cta.body ? `<p>${escapeHtml(cta.body)}</p>` : ""}
      ${renderLinks(cta.links, "cta-links")}
    </div>
  </section>`;
}

function collectLocalAssets(value, results = []) {
  if (Array.isArray(value)) value.forEach((entry) => collectLocalAssets(entry, results));
  else if (value && typeof value === "object") Object.values(value).forEach((entry) => collectLocalAssets(entry, results));
  else if (typeof value === "string" && value.startsWith("assets/")) results.push(value);
  return results;
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

async function validateProject(project, content, config) {
  const errors = [];
  const warnings = [];
  if (!content?.meta?.title) errors.push("meta.title is required");
  if (!Array.isArray(content?.hero?.titleLines) || content.hero.titleLines.length === 0) errors.push("hero.titleLines must contain at least one line");
  if (!Array.isArray(content?.metrics) || content.metrics.length === 0) errors.push("metrics must contain at least one item");
  if (!Array.isArray(content?.sections) || content.sections.length === 0) errors.push("sections must contain at least one section");

  const ids = new Set();
  for (const [index, section] of (content.sections || []).entries()) {
    if (!section.id || !/^[a-z0-9][a-z0-9-]*$/.test(section.id)) errors.push(`sections[${index}].id must use lowercase letters, digits, and hyphens`);
    else if (ids.has(section.id)) errors.push(`Duplicate section id: ${section.id}`);
    else ids.add(section.id);
    if (!KNOWN_TYPES.has(section.type)) errors.push(`Unsupported section type at ${section.id || index}: ${section.type}`);
    if (!section.title) warnings.push(`Section ${section.id || index} has no title`);
  }

  for (const asset of new Set(collectLocalAssets(content))) {
    const assetPath = path.resolve(project, asset);
    const exists = await stat(assetPath).then((s) => s.isFile()).catch(() => false);
    if (!exists) errors.push(`Missing local asset: ${asset}`);
  }

  if (!config.visualTheme) errors.push("site.config.json requires visualTheme");
  if (!config.colorScheme) errors.push("site.config.json requires colorScheme");
  return { errors, warnings };
}

function tokenCss(tokens) {
  return Object.entries(tokens)
    .filter(([key, value]) => /^[a-z0-9-]+$/.test(key) && ["string", "number"].includes(typeof value))
    .map(([key, value]) => `--${key}:${String(value).replace(/[{};]/g, "")};`)
    .join("");
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const project = path.resolve(options.project);
  const contentPath = path.join(project, "content.json");
  const configPath = path.join(project, "site.config.json");
  const content = await readJson(contentPath);
  const config = await readJson(configPath);
  const visualName = options.visual || config.visualTheme;
  const colorName = options.colors || config.colorScheme;
  const visualPath = path.join(project, "themes", "visual", `${visualName}.json`);
  const colorPath = path.join(project, "themes", "colors", `${colorName}.json`);
  const visual = await readJson(visualPath).catch(() => {
    throw new Error(`Unknown visual theme: ${visualName}`);
  });
  const colors = await readJson(colorPath).catch(() => {
    throw new Error(`Unknown color scheme: ${colorName}`);
  });
  const validation = await validateProject(project, content, config);
  validation.warnings.forEach((warning) => console.warn(`Warning: ${warning}`));
  if (validation.errors.length) throw new Error(`Validation failed:\n- ${validation.errors.join("\n- ")}`);

  console.log(`Validated: ${content.meta.title}`);
  console.log(`Theme: ${visualName} + ${colorName}`);
  if (options.validateOnly) return;

  const outDir = path.resolve(project, options.out);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  const templateDir = path.join(project, "template");
  let html = await readFile(path.join(templateDir, "index.template.html"), "utf8");
  const tokens = { ...(visual.tokens || {}), ...(colors.tokens || {}), ...(config.customTokens || {}) };
  const sections = (content.sections || []).map(renderSection).join("");
  const page = `${renderNav(content)}${renderHero(content)}<main>${sections}${renderFinalCta(content)}</main><footer><div class="wrap">${escapeHtml(content.meta.footer || "")}</div></footer>`;

  const replacements = {
    "{{LANG}}": escapeHtml(content.meta.lang || "zh-CN"),
    "{{TITLE}}": escapeHtml(content.meta.title),
    "{{DESCRIPTION}}": escapeHtml(content.meta.description || ""),
    "{{VISUAL_THEME}}": escapeHtml(visualName),
    "{{COLOR_SCHEME}}": escapeHtml(colorName),
    "{{TOKENS}}": tokenCss(tokens),
    "{{PAGE}}": page
  };
  for (const [key, value] of Object.entries(replacements)) html = html.replaceAll(key, value);

  await writeFile(path.join(outDir, "index.html"), html);
  await cp(path.join(templateDir, "styles.css"), path.join(outDir, "styles.css"));
  await cp(path.join(templateDir, "app.js"), path.join(outDir, "app.js"));
  const assetsDir = path.join(project, "assets");
  const hasAssets = await stat(assetsDir).then((s) => s.isDirectory()).catch(() => false);
  if (hasAssets) await cp(assetsDir, path.join(outDir, "assets"), { recursive: true });

  console.log(`Built: ${path.join(outDir, "index.html")}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
