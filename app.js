(() => {
  const raw = window.WAIC_DATA;
  if (!raw) return;
  const queryParams = new URLSearchParams(location.search);
  const detailSection = queryParams.get("section");
  const requestedCategory = queryParams.get("category");
  const requestedSubCategory = queryParams.get("subcategory");
  if (document.body.classList.contains("detail-mode")) {
    if (detailSection === "ecosystem") {
      location.replace("index.html#ecosystem");
      return;
    }
    const validSection = ["landscape", "directory"].includes(detailSection) ? detailSection : "landscape";
    document.body.dataset.section = validSection;
    document.querySelectorAll("nav a").forEach(link => {
      link.classList.toggle("active", link.href.includes(`section=${validSection}`));
    });
  }

  const headers = raw.exhibitors[0];
  const rows = raw.exhibitors.slice(1).map(row => Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ""])));
  const isListedPage = document.body.classList.contains("listed-mode");
  const listedKind = value => {
    const text = String(value || "");
    if (!/上市/.test(text) || /非上市|未上市|拟上市|上市辅导|上市申请|多家控股上市公司|旗下有.*上市公司|旗下上市公司/.test(text)) return "";
    if (/母公司|最终母公司|控股股东.*上市|隶属已上市|上市公司.*(?:子公司|体系|控股链)|旗下.*上市|集团.*未整体上市|本主体为其子公司|中国子公司/.test(text)) return "listed-parent";
    return /已上市|上市[:：\(（]/.test(text) ? "listed-direct" : "";
  };
  const financingLabels = {
    "financing-ipo": "IPO／上市融资",
    "financing-follow-on": "上市后再融资",
    "financing-pre-ipo": "上市前融资",
    "financing-parent": "母公司上市"
  };
  const financingKind = (value, kind) => {
    const text = String(value || "");
    if (kind === "listed-parent") return "financing-parent";
    if (/配股|定向增发|定增|可转债|再融资|增发|债券融资/.test(text)) return "financing-follow-on";
    if (/拟.{0,6}上市|递表|聆讯|上市辅导|Pre-?IPO|IPO前/i.test(text) && !/已上市|挂牌/.test(text)) return "financing-pre-ipo";
    return "financing-ipo";
  };
  const listedRows = rows.filter(d => listedKind(d["最新融资轮次"]));
  const mergedListedRows = [...listedRows.reduce((map, row) => {
    const name = row["公司名称"].trim();
    if (!map.has(name)) map.set(name, { ...row, __entries: [] });
    map.get(name).__entries.push(row);
    return map;
  }, new Map()).values()].map(row => ({
    ...row,
    __listedKind: listedKind(row["最新融资轮次"]),
    __financingKind: financingKind(row["最新融资轮次"], listedKind(row["最新融资轮次"])),
    "展馆": [...new Set(row.__entries.map(d => d["展馆"]))].join(" / "),
    "展厅/展位号": [...new Set(row.__entries.map(d => d["展厅/展位号"]))].join(" · ")
  }));
  const sourceRows = isListedPage ? mergedListedRows : rows;
  const categories = [...new Set(sourceRows.map(d => d["行业分类"]))];
  const subCategories = [...new Set(sourceRows.map(d => d["细分领域"]))];
  const cities = [...new Set(sourceRows.map(d => d["注册地点"]).filter(Boolean))];
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
  const tally = (items, key) => Object.entries(items.reduce((a, d) => {
    const value = typeof key === "function" ? key(d) : d[key];
    a[value] = (a[value] || 0) + 1;
    return a;
  }, {})).sort((a, b) => b[1] - a[1]);

  const industryStats = tally(rows, "行业分类");
  const venueStats = tally(rows, "展馆").filter(([name]) => name !== "其他");
  let pageSize = 18;
  let filtered = [...sourceRows];

  function startParticleField() {
    const canvas = document.createElement("canvas");
    canvas.className = "particle-field";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);
    const context = canvas.getContext("2d");
    if (!context) return;

    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: -1000, y: -1000 };
    let width = 0;
    let height = 0;
    let particles = [];
    let frame;

    const reset = () => {
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      width = innerWidth;
      height = innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const amount = width < 600 ? 28 : Math.min(72, Math.round(width / 22));
      particles = Array.from({ length: amount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.5 + .45,
        vx: (Math.random() - .5) * .22,
        vy: (Math.random() - .5) * .22,
        alpha: Math.random() * .42 + .18
      }));
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      particles.forEach((particle, index) => {
        if (!reduceMotion) {
          const dx = particle.x - pointer.x;
          const dy = particle.y - pointer.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 110 && distance > 0) {
            particle.x += dx / distance * .38;
            particle.y += dy / distance * .38;
          }
          particle.x = (particle.x + particle.vx + width) % width;
          particle.y = (particle.y + particle.vy + height) % height;
        }
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fillStyle = `rgba(190, 105, 255, ${particle.alpha})`;
        context.fill();

        for (let next = index + 1; next < particles.length; next++) {
          const other = particles[next];
          const distance = Math.hypot(particle.x - other.x, particle.y - other.y);
          if (distance < 105) {
            context.beginPath();
            context.moveTo(particle.x, particle.y);
            context.lineTo(other.x, other.y);
            context.strokeStyle = `rgba(168, 85, 247, ${(1 - distance / 105) * .095})`;
            context.lineWidth = .6;
            context.stroke();
          }
        }
      });
      if (!reduceMotion && !document.hidden) frame = requestAnimationFrame(draw);
    };

    reset();
    draw();
    addEventListener("resize", reset, { passive: true });
    addEventListener("pointermove", event => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && !reduceMotion) draw();
    });
  }
  const directoryUrl = (category, subCategory) => {
    const params = new URLSearchParams({ section: "directory", category, subcategory: subCategory });
    return `details.html?${params.toString()}`;
  };

  function startHeroOrbit() {
    const outer = $(".orbit-a");
    const inner = $(".orbit-b");
    if (!outer || !inner || typeof outer.animate !== "function") return;
    outer.getAnimations().forEach(animation => animation.cancel());
    inner.getAnimations().forEach(animation => animation.cancel());
    outer.animate(
      [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
      { duration: 7000, iterations: Infinity, easing: "linear" }
    );
    inner.animate(
      [{ transform: "rotate(360deg)" }, { transform: "rotate(0deg)" }],
      { duration: 11000, iterations: Infinity, easing: "linear" }
    );
  }

  function animateCount() {
    const el = $("[data-count]");
    if (!el) return;
    const end = +el.dataset.count;
    const start = performance.now();
    const duration = 1200;
    const tick = now => {
      const p = Math.max(0, Math.min(1, (now - start) / duration));
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))).toLocaleString("zh-CN");
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function animateImpactCounts() {
    const section = $("#impact");
    const counters = $$("[data-impact-count]");
    if (!section || !counters.length) return;

    const animateCounter = el => {
      const end = Number(el.dataset.impactCount);
      const decimals = String(el.dataset.impactCount).split(".")[1]?.length || 0;
      const numberNode = [...el.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
      if (!numberNode || !Number.isFinite(end)) return;
      const formatter = new Intl.NumberFormat("zh-CN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
      const duration = 1500;
      const delay = Number(el.dataset.countDelay) || 0;

      numberNode.nodeValue = formatter.format(0);
      setTimeout(() => {
        const start = performance.now();
        const tick = now => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 4);
          numberNode.nodeValue = formatter.format(end * eased);
          if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, delay);
    };

    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      counters.forEach(animateCounter);
    }, { threshold: .25 });

    observer.observe(section);
  }

  function renderIndustries() {
    const container = $("#industryGrid");
    if (!container) return;
    container.innerHTML = industryStats.map(([name, count], i) => `
      <div class="industry-card">
        <span class="rank">${String(i + 1).padStart(2, "0")} / 08</span>
        <h3>${esc(name)}</h3>
        <strong class="count">${count}</strong>
      </div>`).join("");
  }

  function renderIndustryMaps() {
    const container = $("#industryMaps");
    if (!container) return;
    container.innerHTML = industryStats.map(([category, total], index) => {
      const children = tally(rows.filter(d => d["行业分类"] === category), "细分领域");
      return `<article class="industry-map">
        <header class="industry-map-hero">
          <span>${String(index + 1).padStart(2, "0")} / 08</span>
          <div>
            <h3>${esc(category)}</h3>
            <p>${children.length} 个细分领域</p>
          </div>
          <strong>${total}</strong>
        </header>
        <div class="industry-map-modules">
          ${children.map(([name, count], childIndex) => `<a class="industry-map-module" href="${esc(directoryUrl(category, name))}" aria-label="查看${esc(name)}的${count}家展商">
            <span>${String(childIndex + 1).padStart(2, "0")} / ${String(children.length).padStart(2, "0")}</span>
            <h4>${esc(name)}</h4>
            <strong>${count}</strong>
            <i aria-hidden="true">↗</i>
          </a>`).join("")}
        </div>
      </article>`;
    }).join("");
  }

  function renderSubIndustries() {
    const container = $("#subIndustryGroups");
    if (!container) return;
    container.innerHTML = industryStats.map(([category, total]) => {
      const children = tally(rows.filter(d => d["行业分类"] === category), "细分领域");
      const max = children[0]?.[1] || 1;
      return `<article class="subindustry-group">
        <div class="subindustry-group-head">
          <h4>${esc(category)}</h4>
          <strong>${total}</strong>
        </div>
        <div class="subindustry-list">
          ${children.map(([name, count]) => `<div class="subindustry-item">
            <span>${esc(name)}</span><i style="--bar:${count / max * 100}%"></i><b>${count}</b>
          </div>`).join("")}
        </div>
      </article>`;
    }).join("");
  }

  function renderVenueAtlas() {
    const container = $("#venueAtlas");
    if (!container) return;
    container.innerHTML = venueStats.map(([name, total], venueIndex) => {
      const venueRows = rows.filter(d => d["展馆"] === name);
      const fields = tally(venueRows, "行业分类");
      return `<article class="venue-card">
        <header class="venue-card-head">
          <span>${String(venueIndex + 1).padStart(2, "0")} / ${String(venueStats.length).padStart(2, "0")}</span>
          <h3>${esc(name)}</h3>
          <div><strong>${total}</strong><small>家展商</small></div>
        </header>
        <div class="venue-fields">
          ${fields.map(([fieldName, fieldTotal]) => {
            const details = tally(venueRows.filter(d => d["行业分类"] === fieldName), "细分领域");
            return `<section class="venue-field">
              <div class="venue-field-head">
                <h4>${esc(fieldName)}</h4>
                <span><b>${fieldTotal}</b> · ${(fieldTotal / total * 100).toFixed(1)}%</span>
              </div>
              <div class="venue-subfields">
                ${details.map(([detailName, count]) => `<div>
                  <span>${esc(detailName)}</span>
                  <i style="--share:${count / fieldTotal * 100}%"></i>
                  <b>${count}</b>
                </div>`).join("")}
              </div>
            </section>`;
          }).join("")}
        </div>
      </article>`;
    }).join("");
  }

  function renderVenueShowcase() {
    const container = $("#venueList");
    if (!container) return;
    container.innerHTML = venueStats.map(([name, count], i) => `
      <button class="venue-option ${i === 0 ? "active" : ""}" data-venue="${esc(name)}">
        <span>${String(i + 1).padStart(2, "0")}</span>
        <strong>${esc(name)}</strong>
        <b>${count}</b>
      </button>`).join("");
    showVenue(venueStats[0][0]);
    const ring = $(".venue-ring");
    const breakdown = $("#venueBreakdown");
    const syncOrbitRadius = () => {
      const outerRadius = ring.getBoundingClientRect().width / 2;
      breakdown.style.setProperty("--orbit-radius-outer", `${outerRadius}px`);
      breakdown.style.setProperty("--orbit-radius-inner", `${outerRadius * .76}px`);
    };
    syncOrbitRadius();
    new ResizeObserver(syncOrbitRadius).observe(ring);
  }

  function showVenue(name) {
    $$(".venue-option").forEach(button => button.classList.toggle("active", button.dataset.venue === name));
    const venueRows = rows.filter(d => d["展馆"] === name);
    $("#venueCount").textContent = venueRows.length;
    $("#venueLabel").textContent = name;
    const topFields = tally(venueRows, "行业分类").slice(0, 4);
    const max = topFields[0]?.[1] || 1;
    const angles = [-34, 62, 154, 242];
    $("#venueBreakdown").innerHTML = topFields.map(([label, count], index) => `
      <div class="venue-data-anchor" style="--angle:${angles[index]}deg;--counter-angle:${-angles[index]}deg;--radius:var(--orbit-radius-${index % 2 ? "inner" : "outer"})">
        <div class="venue-data-position">
          <div class="venue-data-counter">
            <div class="venue-data-point" style="--point-size:${10 + count / max * 8}px">
              <i aria-hidden="true"></i>
              <span>${esc(label)}</span>
              <b>${count}</b>
            </div>
          </div>
        </div>
      </div>`).join("");
    $("#venueBreakdown").setAttribute("aria-label", `${name}重点行业构成`);
  }

  const ecosystemLayers = [
    {
      key: "infrastructure",
      index: "01",
      title: "基础设施层",
      subtitle: "芯片 · 算力 · 云 · 数据底座",
      categories: ["算力·芯片·基础设施", "机构与平台"]
    },
    {
      key: "technology",
      index: "02",
      title: "技术层",
      subtitle: "大模型 · 算法 · 智能硬件",
      categories: ["大模型与生成式AI", "AI技术与算法", "机器人与智能硬件"]
    },
    {
      key: "application",
      index: "03",
      title: "应用层",
      subtitle: "行业方案 · 企业服务 · 智能汽车",
      categories: ["行业AI应用", "企业服务与营销", "智能网联汽车"]
    }
  ];

  function renderEcosystem() {
    const container = $("#ecosystemGraph");
    if (!container) return;
    container.innerHTML = ecosystemLayers.map(layer => {
      const layerRows = rows.filter(row => layer.categories.includes(row["行业分类"]));
      const fields = tally(layerRows, "细分领域");
      return `<article class="ecosystem-layer ecosystem-${layer.key}">
        <header>
          <span>${layer.index} / VALUE CHAIN</span>
          <div>
            <h3>${layer.title}</h3>
            <strong>${layerRows.length}</strong>
            <p>${layer.subtitle}</p>
          </div>
        </header>
        <div class="ecosystem-fields">
          ${fields.map(([field, count]) => {
            const companies = layerRows.filter(row => row["细分领域"] === field);
            return `<section class="ecosystem-field">
              <div><h4>${esc(field)}</h4><span>${count}</span></div>
              <div class="company-nodes" aria-label="${esc(field)}：${count} 家公司">
                ${companies.map(company => `<button
                  class="company-node"
                  data-id="${esc(company["序号"])}"
                  aria-label="${esc(company["公司名称"])}"
                  title="${esc(company["公司名称"])}"
                ></button>`).join("")}
              </div>
            </section>`;
          }).join("")}
        </div>
      </article>`;
    }).join("");
  }

  const cityCoordinates = {
    "北京": [116.4074, 39.9042], "上海": [121.4737, 31.2304], "广州": [113.2644, 23.1291],
    "杭州": [120.1551, 30.2741], "南京": [118.7969, 32.0603], "深圳": [114.0579, 22.5431],
    "香港": [114.1694, 22.3193], "武汉": [114.3054, 30.5931], "济南": [117.1201, 36.6512],
    "天津": [117.2008, 39.0842], "成都": [104.0665, 30.5728], "合肥": [117.2272, 31.8206],
    "福州": [119.2965, 26.0745], "长沙": [112.9388, 28.2282], "郑州": [113.6254, 34.7466],
    "重庆": [106.5516, 29.5630], "宁波": [121.5503, 29.8746], "沈阳": [123.4315, 41.8057],
    "台湾": [121.0, 23.7], "绍兴": [120.5821, 30.0512], "西宁": [101.7782, 36.6171],
    "嘉兴": [120.7555, 30.7461], "南宁": [108.3669, 22.8170], "厦门": [118.0894, 24.4798],
    "无锡": [120.3119, 31.4912], "贵阳": [106.6302, 26.6477], "西安": [108.9398, 34.3416],
    "苏州": [120.5853, 31.2989], "保定": [115.4646, 38.8740], "青岛": [120.3826, 36.0671],
    "昆山": [120.9807, 31.3856], "昆明": [102.8329, 24.8801], "三明": [117.6389, 26.2634],
    "绵阳": [104.6796, 31.4675], "常州": [119.9741, 31.8112], "漳州": [117.6471, 24.5130],
    "黄冈": [114.8724, 30.4537], "金华": [119.6474, 29.0792], "烟台": [121.4479, 37.4638],
    "南昌": [115.8582, 28.6829], "宣城": [118.7588, 30.9407], "呼和浩特": [111.7492, 40.8426],
    "兰州": [103.8343, 36.0611]
  };

  const crowdedRegionBounds = [
    { minLon: 115, maxLon: 118.3, minLat: 38.2, maxLat: 41.2 },
    { minLon: 117, maxLon: 122.6, minLat: 28.5, maxLat: 33 },
    { minLon: 112.5, maxLon: 115.5, minLat: 21.5, maxLat: 24.5 }
  ];
  const isInCrowdedRegion = ([lon, lat]) => crowdedRegionBounds.some(bounds =>
    lon >= bounds.minLon && lon <= bounds.maxLon &&
    lat >= bounds.minLat && lat <= bounds.maxLat
  );

  const mapBounds = { minLon: 73, maxLon: 135, minLat: 18, maxLat: 54 };
  const projectPoint = ([lon, lat]) => [
    50 + (lon - mapBounds.minLon) / (mapBounds.maxLon - mapBounds.minLon) * 900,
    40 + (mapBounds.maxLat - lat) / (mapBounds.maxLat - mapBounds.minLat) * 640
  ];

  function geometryPath(geometry) {
    const polygons = geometry.type === "MultiPolygon" ? geometry.coordinates : [geometry.coordinates];
    return polygons.map(polygon => polygon.map(ring => ring.map((point, index) => {
      const [x, y] = projectPoint(point);
      return `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ") + " Z").join(" ")).join(" ");
  }

  async function renderChinaOutline() {
    const svg = $("#chinaMapSvg");
    if (!svg) return;
    try {
      let geojson = window.CHINA_GEOJSON;
      if (!geojson) {
        const response = await fetch("data/china.geojson");
        if (!response.ok) throw new Error(`Map data request failed: ${response.status}`);
        geojson = await response.json();
      }
      svg.innerHTML = `
        <defs>
          <linearGradient id="mapFill" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stop-color="#17121d"></stop>
            <stop offset="1" stop-color="#0d0b10"></stop>
          </linearGradient>
        </defs>
        <g class="map-grid">
          ${[160, 280, 400, 520, 640, 760, 880].map(x => `<line x1="${x}" y1="36" x2="${x}" y2="684"></line>`).join("")}
          ${[140, 260, 380, 500, 620].map(y => `<line x1="46" y1="${y}" x2="954" y2="${y}"></line>`).join("")}
        </g>
        ${geojson.features.map(feature => `<path class="china-shape" d="${geometryPath(feature.geometry)}"></path>`).join("")}`;
    } catch {
      svg.innerHTML = `<text class="map-error" x="500" y="360" text-anchor="middle">地图边界载入失败</text>`;
    }
  }

  function renderGeography() {
    const map = $("#chinaMap");
    if (!map) return;
    const bubbleLayer = $("#cityBubbles");
    const geoPanel = $(".geo-panel");
    const filter = $("#geoCategoryFilter");
    categories.forEach(category => filter.insertAdjacentHTML("beforeend", `<option value="${esc(category)}">${esc(category)}</option>`));
    renderChinaOutline();

    const syncBubbleLayer = () => {
      const width = map.clientWidth;
      const height = map.clientHeight;
      const scale = Math.min(width / 1000, height / 720);
      const renderedWidth = 1000 * scale;
      const renderedHeight = 720 * scale;
      Object.assign(bubbleLayer.style, {
        left: `${(width - renderedWidth) / 2}px`,
        top: "0px",
        width: `${renderedWidth}px`,
        height: `${renderedHeight}px`
      });
      geoPanel.style.maxHeight = `${height}px`;
    };
    syncBubbleLayer();
    new ResizeObserver(syncBubbleLayer).observe(map);

    const update = (category = "") => {
      const scopedRows = category ? rows.filter(row => row["行业分类"] === category) : rows;
      const cityStats = tally(scopedRows.filter(row => cityCoordinates[row["注册地点"]]), "注册地点");
      const max = cityStats[0]?.[1] || 1;
      const domesticTotal = cityStats.reduce((sum, [, count]) => sum + count, 0);
      const foreignTotal = scopedRows.filter(row => row["注册地点"] && row["注册地点"] !== "信息待补充" && !cityCoordinates[row["注册地点"]]).length;
      const missingTotal = scopedRows.filter(row => !row["注册地点"] || row["注册地点"] === "信息待补充").length;
      const topCities = cityStats.slice(0, 8);
      const topCityNames = new Set(topCities.map(([city]) => city));
      const visibleCities = cityStats.filter(([city]) =>
        topCityNames.has(city) || !isInCrowdedRegion(cityCoordinates[city])
      );

      bubbleLayer.innerHTML = visibleCities.map(([city, count]) => {
        const [x, y] = projectPoint(cityCoordinates[city]);
        const size = 13 + Math.sqrt(count / max) * 45;
        return `<button class="city-bubble" data-city="${esc(city)}"
          style="--x:${x / 10}%;--y:${y / 7.2}%;--size:${size}px"
          aria-label="${esc(city)}：${count} 家公司">
          <i></i><span>${esc(city)}</span><b>${count}</b>
        </button>`;
      }).join("");

      $("#geoSummary").innerHTML = `
        <p class="section-index">${category ? esc(category) : "ALL INDUSTRIES"}</p>
        <div><strong>${domesticTotal}</strong><span>家国内可定位公司</span></div>
        <dl>
          <div><dt>覆盖城市</dt><dd>${cityStats.length}</dd></div>
          <div><dt>海外注册</dt><dd>${foreignTotal}</dd></div>
          <div><dt>地点待补充</dt><dd>${missingTotal}</dd></div>
        </dl>
        <ol>${topCities.map(([city, count]) => `<li><button data-city="${esc(city)}"><span>${esc(city)}</span><b>${count}</b></button></li>`).join("")}</ol>`;
      showCity(cityStats[0]?.[0], scopedRows);
    };

    const showCity = (city, scopedRows = filter.value ? rows.filter(row => row["行业分类"] === filter.value) : rows) => {
      if (!city) return;
      const cityRows = scopedRows.filter(row => row["注册地点"] === city);
      const fields = tally(cityRows, "行业分类");
      $$(".city-bubble").forEach(bubble => bubble.classList.toggle("active", bubble.dataset.city === city));
      $("#geoCityDetail").innerHTML = `
        <header><p>SELECTED CITY</p><h3>${esc(city)}</h3><strong>${cityRows.length}</strong></header>
        <div class="geo-field-list">
          ${fields.map(([field, count]) => `<div><span>${esc(field)}</span><b>${count}</b></div>`).join("")}
        </div>
        <div class="geo-company-list">
          ${cityRows.slice(0, 3).map(company => `<button data-id="${esc(company["序号"])}">${esc(company["公司名称"])}</button>`).join("")}
          ${cityRows.length > 3 ? `<p>另有 ${cityRows.length - 3} 家公司</p>` : ""}
        </div>`;
    };

    filter.addEventListener("change", () => update(filter.value));
    bubbleLayer.addEventListener("click", event => {
      const bubble = event.target.closest("[data-city]");
      if (bubble) showCity(bubble.dataset.city);
    });
    $("#geoSummary").addEventListener("click", event => {
      const button = event.target.closest("[data-city]");
      if (button) showCity(button.dataset.city);
    });
    $("#geoCityDetail").addEventListener("click", event => {
      const company = event.target.closest("[data-id]");
      if (company) openCompany(company.dataset.id);
    });
    update();
  }

  function renderCityIndustryMatrix() {
    const container = $("#cityIndustryMatrix");
    if (!container) return;
    const cityOrder = ["北京", "上海", "杭州", "广州", "南京", "深圳", "香港", "武汉"];
    const cityRows = cityOrder.map(city => {
      const entries = rows.filter(row => row["注册地点"] === city);
      return { city, entries, total: entries.length };
    });
    const fieldOrder = categories.flatMap(category =>
      [...new Set(rows.filter(row => row["行业分类"] === category).map(row => row["细分领域"]))]
        .map(field => ({ category, field }))
    );
    const matrix = cityRows.map(city => ({
      ...city,
      values: Object.fromEntries(fieldOrder.map(({ field }) => [
        field,
        city.entries.filter(row => row["细分领域"] === field).length
      ]))
    }));
    let metric = "count";
    let selected = { city: "北京", field: "" };
    const entropy = city => {
      const values = Object.values(city.values).filter(Boolean);
      return -values.reduce((sum, value) => {
        const p = value / city.total;
        return sum + p * Math.log(p);
      }, 0) / Math.log(fieldOrder.length);
    };
    const rankedFields = city => fieldOrder
      .map(({ field }) => ({ field, count: city.values[field], share: city.values[field] / city.total }))
      .sort((a, b) => b.count - a.count);
    const cityByName = name => matrix.find(item => item.city === name);
    const strongestLift = name => {
      const city = cityByName(name);
      return fieldOrder.map(({ field }) => {
        const overall = rows.filter(row => row["细分领域"] === field).length / rows.length;
        const share = city.values[field] / city.total;
        return { field, lift: overall ? share / overall : 0, count: city.values[field] };
      }).filter(item => item.count >= 2).sort((a, b) => b.lift - a.lift)[0];
    };
    const beijingTop = rankedFields(cityByName("北京"))[0];
    const shanghai = cityByName("上海");
    const shanghaiThemes = [
      { label: "大模型", fields: ["AI基础大模型", "AI Agent/智能应用", "AIGC·视频生成", "AIGC·图像/设计", "AIGC·3D/空间", "数字人/虚拟人"] },
      { label: "机器人", fields: ["具身智能/人形机器人", "工业机器人/智能制造", "服务/消费机器人"] },
      { label: "算力", fields: ["AI芯片/算力芯片", "智能算力/数据中心/云"] }
    ].map(group => ({ ...group, count: group.fields.reduce((sum, field) => sum + (shanghai.values[field] || 0), 0) }))
      .sort((a, b) => b.count - a.count);
    const balanced = [...matrix].sort((a, b) => entropy(b) - entropy(a))[0];
    const hangzhouLift = strongestLift("杭州");
    const guangzhouLift = strongestLift("广州");

    $("#matrixInsights").innerHTML = `
      <article><span>北京领先方向</span><strong>${esc(beijingTop.field)}</strong><p>${beijingTop.count} 家，占北京 ${Math.round(beijingTop.share * 100)}%</p></article>
      <article><span>上海结构偏向</span><strong>${esc(shanghaiThemes[0].label)}</strong><p>${shanghaiThemes[0].count} 家，高于${shanghaiThemes[1].label}与${shanghaiThemes[2].label}</p></article>
      <article><span>杭广异常突出</span><strong>${esc(hangzhouLift.field)} / ${esc(guangzhouLift.field)}</strong><p>相对全样本集中度最高</p></article>
      <article><span>结构最均衡</span><strong>${esc(balanced.city)}</strong><p>39 领域均衡指数 ${Math.round(entropy(balanced) * 100)}</p></article>`;

    const renderDetail = () => {
      const city = cityByName(selected.city);
      if (selected.field) {
        const count = city.values[selected.field];
        const fieldTotal = rows.filter(row => row["细分领域"] === selected.field).length;
        $("#matrixDetail").innerHTML = `<b>${esc(selected.city)} · ${esc(selected.field)}</b><span>${count} 家 · 占该城市 ${((count / city.total) * 100).toFixed(1)}% · 占该领域全部样本 ${((count / fieldTotal) * 100).toFixed(1)}%</span>`;
      } else {
        const top = rankedFields(city).slice(0, 3);
        $("#matrixDetail").innerHTML = `<b>${esc(city.city)} · ${city.total} 家</b><span>前三方向：${top.map(item => `${esc(item.field)} ${item.count}`).join(" · ")} · 均衡指数 ${Math.round(entropy(city) * 100)}</span>`;
      }
    };
    const render = () => {
      const values = matrix.flatMap(city => fieldOrder.map(({ field }) =>
        metric === "count" ? city.values[field] : city.values[field] / city.total
      ));
      const max = Math.max(...values, 1);
      let previousCategory = "";
      container.innerHTML = `
        <div class="matrix-grid matrix-grid-head">
          <span class="matrix-corner">细分领域 / 城市</span>
          ${matrix.map(city => `<button type="button" class="matrix-city ${selected.city === city.city && !selected.field ? "selected" : ""}" data-matrix-city="${esc(city.city)}"><b>${esc(city.city)}</b><small>${city.total}</small></button>`).join("")}
        </div>
        ${fieldOrder.map(({ category, field }) => {
          const startsGroup = category !== previousCategory;
          previousCategory = category;
          return `<div class="matrix-grid matrix-row ${startsGroup ? "group-start" : ""}" data-matrix-row="${esc(field)}">
            <div class="matrix-field"><small>${startsGroup ? esc(category) : ""}</small><span>${esc(field)}</span></div>
            ${matrix.map(city => {
              const count = city.values[field];
              const share = count / city.total;
              const value = metric === "count" ? count : share;
              const intensity = count ? .14 + .86 * Math.pow(value / max, .62) : .035;
              const label = metric === "count" ? count : `${(share * 100).toFixed(1)}%`;
              const active = selected.city === city.city && selected.field === field;
              return `<button type="button" class="matrix-cell ${active ? "selected" : ""}" style="--heat:${intensity.toFixed(3)}" data-matrix-city="${esc(city.city)}" data-matrix-field="${esc(field)}" aria-label="${esc(city.city)}，${esc(field)}，${count} 家，占比 ${(share * 100).toFixed(1)}%"><span>${count ? label : "–"}</span></button>`;
            }).join("")}
          </div>`;
        }).join("")}`;
      requestAnimationFrame(() => {
        const shell = container.closest(".city-matrix-shell");
        const lastVisibleRow = container.querySelector('[data-matrix-row="网络与数据安全"]');
        if (shell && lastVisibleRow) {
          shell.style.setProperty("--matrix-fold", `${lastVisibleRow.offsetTop + lastVisibleRow.offsetHeight + 4}px`);
        }
      });
      renderDetail();
    };
    container.addEventListener("click", event => {
      const target = event.target.closest("[data-matrix-city]");
      if (!target) return;
      selected = { city: target.dataset.matrixCity, field: target.dataset.matrixField || "" };
      render();
    });
    $$(".matrix-metric button").forEach(button => button.addEventListener("click", () => {
      metric = button.dataset.matrixMetric;
      $$(".matrix-metric button").forEach(item => item.classList.toggle("active", item === button));
      $("#matrixMetricNote").textContent = metric === "count"
        ? "同一领域横向颜色越亮，企业数量越多；向上滑动查看其余领域。"
        : "颜色越亮，该领域在城市产业结构中的占比越高；向上滑动查看其余领域。";
      render();
    }));
    render();
  }

  function renderCapitalNetwork() {
    const chart = $("#capitalChart");
    if (!chart) return;
    const investorDefs = [
      { name: "阿里系", short: "阿里", pattern: /阿里|Alibaba|蚂蚁集团|Ant Group/i },
      { name: "腾讯", short: "腾讯", pattern: /腾讯|Tencent/i },
      { name: "红杉", short: "红杉", pattern: /红杉|Sequoia/i },
      { name: "IDG 资本", short: "IDG", pattern: /\bIDG\b|IDG资本/i },
      { name: "国资体系", short: "国资", pattern: /国资|国有|政府引导基金|产业基金|国家.{0,8}基金|市属|区属/i },
      { name: "高瓴", short: "高瓴", pattern: /高瓴|Hillhouse/i },
      { name: "深创投", short: "深创投", pattern: /深创投|深圳市创新投资/i },
      { name: "启明创投", short: "启明", pattern: /启明创投|Qiming/i },
      { name: "联想创投", short: "联想创投", pattern: /联想创投|Lenovo Capital/i },
      { name: "百度系", short: "百度", pattern: /百度|Baidu/i },
      { name: "经纬创投", short: "经纬", pattern: /经纬中国|经纬创投|Matrix Partners/i },
      { name: "美团系", short: "美团", pattern: /美团|Meituan/i },
      { name: "中科创星", short: "中科创星", pattern: /中科创星/i },
      { name: "软银", short: "软银", pattern: /软银|SoftBank/i },
      { name: "顺为资本", short: "顺为", pattern: /顺为资本|Shunwei/i },
      { name: "京东系", short: "京东", pattern: /京东|JD\.com/i }
    ];
    const investors = investorDefs.map(def => {
      const matched = rows.filter(row => def.pattern.test(row["投资/股东信息"]));
      const companies = [...matched.reduce((map, row) => {
        const name = row["公司名称"].trim();
        if (!map.has(name)) map.set(name, row);
        return map;
      }, new Map()).values()];
      return { ...def, companies };
    }).filter(investor => investor.companies.length >= 10);
    let selected = investors[0];
    let view = "network";
    const trunc = (value, length = 16) => value.length > length ? `${value.slice(0, length)}…` : value;
    const countBy = (items, key) => Object.entries(items.reduce((acc, item) => {
      const value = item[key] || "信息待补充";
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {})).sort((a, b) => b[1] - a[1]);
    const investorButtons = $("#capitalInvestors");
    investorButtons.innerHTML = investors.map(investor =>
      `<button type="button" data-investor="${esc(investor.name)}"><b>${esc(investor.short)}</b><span>${investor.companies.length} 家</span></button>`
    ).join("");

    const renderSummary = () => {
      const fields = countBy(selected.companies, "细分领域");
      const cities = countBy(selected.companies, "注册地点");
      $("#capitalSummary").innerHTML = `
        <article><span>关联企业</span><strong>${selected.companies.length}</strong><small>去重公司</small></article>
        <article><span>覆盖赛道</span><strong>${fields.length}</strong><small>${esc(fields.slice(0, 2).map(item => item[0]).join(" / "))}</small></article>
        <article><span>覆盖城市</span><strong>${cities.length}</strong><small>${esc(cities.slice(0, 3).map(item => item[0]).join(" / "))}</small></article>
        <article class="capital-summary-wide"><span>最集中方向</span><strong>${esc(fields[0]?.[0] || "—")}</strong><small>${fields[0]?.[1] || 0} 家，占关联企业 ${Math.round((fields[0]?.[1] || 0) / Math.max(selected.companies.length, 1) * 100)}%</small></article>`;
    };

    const renderNetwork = () => {
      const companies = selected.companies.slice(0, 14);
      const fields = countBy(companies, "细分领域");
      const companyY = index => 44 + index * (530 / Math.max(companies.length - 1, 1));
      const fieldY = index => 70 + index * (470 / Math.max(fields.length - 1, 1));
      const fieldIndex = new Map(fields.map(([name], index) => [name, index]));
      const links = companies.map((company, index) => {
        const y1 = companyY(index);
        const y2 = fieldY(fieldIndex.get(company["细分领域"]));
        return `<path class="capital-link company-field-link" d="M 622 ${y1} C 720 ${y1}, 760 ${y2}, 852 ${y2}"></path>
          <path class="capital-link investor-company-link" d="M 234 310 C 330 310, 350 ${y1}, 442 ${y1}"></path>`;
      }).join("");
      chart.innerHTML = `<svg class="capital-network-svg" viewBox="0 0 1100 620" role="img" aria-label="${esc(selected.name)}关联企业和细分领域网络">
        <title>${esc(selected.name)}：投资方—企业—细分领域关系网络</title>
        <g class="capital-network-links">${links}</g>
        <g class="capital-node investor-node"><rect x="55" y="268" width="179" height="84" rx="2"></rect><text x="78" y="302">${esc(selected.name)}</text><text class="node-count" x="78" y="330">${selected.companies.length} COMPANIES</text></g>
        ${companies.map((company, index) => `<g class="capital-node company-node" data-id="${esc(company["序号"])}"><rect x="442" y="${companyY(index) - 15}" width="180" height="30" rx="1"></rect><text x="452" y="${companyY(index) + 4}">${esc(trunc(company["公司名称"], 18))}</text></g>`).join("")}
        ${fields.map(([field, count], index) => `<g class="capital-node field-node"><rect x="852" y="${fieldY(index) - 18}" width="${145 + count * 8}" height="36" rx="1"></rect><text x="864" y="${fieldY(index) + 4}">${esc(trunc(field, 18))} · ${count}</text></g>`).join("")}
        ${selected.companies.length > companies.length ? `<text class="network-note" x="442" y="606">显示关联企业前 ${companies.length} 家 · 其余 ${selected.companies.length - companies.length} 家计入上方统计</text>` : ""}
      </svg>`;
    };

    const renderSankey = () => {
      const industryNames = categories;
      const investorTotals = investors.map(investor => investor.companies.length);
      const maxInvestor = Math.max(...investorTotals);
      const industryTotals = industryNames.map(industry =>
        selected.companies.filter(company => company["行业分类"] === industry).length
      );
      const maxIndustry = Math.max(...industryTotals, 1);
      const sankeyHeight = Math.max(650, investors.length * 56 + 76);
      const leftY = index => 42 + index * ((sankeyHeight - 84) / Math.max(investors.length - 1, 1));
      const rightY = index => 42 + index * ((sankeyHeight - 84) / Math.max(industryNames.length - 1, 1));
      const links = investors.flatMap((investor, investorIndex) =>
        industryNames.map((industry, industryIndex) => ({
          investor,
          investorIndex,
          industry,
          industryIndex,
          count: investor.companies.filter(company => company["行业分类"] === industry).length
        })).filter(link => link.count)
      );
      chart.innerHTML = `<svg class="capital-sankey-svg" viewBox="0 0 1100 ${sankeyHeight}" role="img" aria-label="${esc(selected.name)}到八大行业的资本关联流向">
        <title>${esc(selected.name)}关联企业的行业分布</title>
        <g class="sankey-links">${links.map(link => {
          const y1 = leftY(link.investorIndex);
          const y2 = rightY(link.industryIndex);
          return `<path class="sankey-link ${selected.name === link.investor.name ? "active" : ""}" d="M 250 ${y1} C 470 ${y1}, 610 ${y2}, 835 ${y2}" style="--flow:${Math.max(2, link.count * 1.8)}" aria-label="${esc(link.investor.name)}流向${esc(link.industry)}：${link.count}家"></path>`;
        }).join("")}</g>
        ${investors.map((investor, index) => `<g class="capital-node sankey-investor ${selected.name === investor.name ? "active" : ""}" data-investor="${esc(investor.name)}"><rect x="55" y="${leftY(index) - 26}" width="${120 + investor.companies.length / maxInvestor * 75}" height="52" rx="2"></rect><text x="68" y="${leftY(index) - 2}">${esc(investor.short)}</text><text class="node-count" x="68" y="${leftY(index) + 17}">${investor.companies.length} 家</text></g>`).join("")}
        ${industryNames.map((industry, index) => `<g class="capital-node sankey-industry ${industryTotals[index] ? "active" : "empty"}"><rect x="835" y="${rightY(index) - 22}" width="${145 + industryTotals[index] / maxIndustry * 120}" height="44" rx="2"></rect><text x="848" y="${rightY(index) + 4}">${esc(trunc(industry, 17))} · ${industryTotals[index]}</text></g>`).join("")}
      </svg>`;
    };

    const render = () => {
      investorButtons.querySelectorAll("button").forEach(button => button.classList.toggle("active", button.dataset.investor === selected.name));
      renderSummary();
      if (view === "network") renderNetwork();
      else renderSankey();
    };
    investorButtons.addEventListener("click", event => {
      const button = event.target.closest("[data-investor]");
      if (!button) return;
      selected = investors.find(investor => investor.name === button.dataset.investor) || selected;
      render();
    });
    $$(".capital-view-toggle button").forEach(button => button.addEventListener("click", () => {
      view = button.dataset.capitalView;
      $$(".capital-view-toggle button").forEach(item => item.classList.toggle("active", item === button));
      render();
    }));
    chart.addEventListener("click", event => {
      const investorNode = event.target.closest("[data-investor]");
      if (investorNode) {
        selected = investors.find(investor => investor.name === investorNode.dataset.investor) || selected;
        render();
        return;
      }
      const companyNode = event.target.closest("[data-id]");
      if (companyNode) openCompany(companyNode.dataset.id);
    });
    render();
  }

  function companyCard(d) {
    return `<button class="company-card" data-id="${d["序号"]}">
      <span class="code"><b>${esc(d["展厅/展位号"])}</b><span>NO.${String(d["序号"]).padStart(3, "0")}</span></span>
      <h3>${esc(d["公司名称"])}</h3>
      <p class="business">${esc(d["主营业务信息"])}</p>
      <span class="tags">${d.__listedKind ? `<span class="listed-tag">${d.__listedKind === "listed-direct" ? "直接上市" : "上市公司旗下"}</span>` : ""}${d.__financingKind ? `<span class="financing-tag">${esc(financingLabels[d.__financingKind])}</span>` : ""}<span>${esc(d["行业分类"])}</span><span>${esc(d["细分领域"])}</span></span>
      <span class="arrow">↗</span>
    </button>`;
  }

  function renderCompanies() {
    if (!$("#companyGrid")) return;
    $("#resultCount").textContent = filtered.length.toLocaleString("zh-CN");
    $("#companyGrid").innerHTML = filtered.slice(0, pageSize).map(companyCard).join("");
    $("#loadMore").hidden = filtered.length <= pageSize;
    $("#emptyState").hidden = filtered.length !== 0;
    $("#companyGrid").hidden = filtered.length === 0;
  }

  function applyFilters() {
    const q = $("#searchInput").value.trim().toLowerCase();
    const category = $("#categoryFilter").value;
    const subCategory = $("#subCategoryFilter").value;
    const city = $("#cityFilter").value;
    const financing = $("#financingFilter")?.value || "";
    filtered = sourceRows.filter(d => {
      const searchable = [d["公司名称"], d["展厅/展位号"], d["主营业务信息"], d["投资/股东信息"], d["最新融资轮次"], d["细分领域"], d["注册地点"]].join(" ").toLowerCase();
      return (!q || searchable.includes(q)) &&
        (!category || d["行业分类"] === category) &&
        (!subCategory || d["细分领域"] === subCategory) &&
        (!city || d["注册地点"] === city) &&
        (!financing || d.__financingKind === financing);
    });
    pageSize = 18;
    renderCompanies();
  }

  function openCompany(id) {
    const d = sourceRows.find(item => String(item["序号"]) === String(id));
    if (!d) return;
    $("#dialogContent").innerHTML = `<div class="dialog-inner">
      <p class="dialog-kicker">${esc(d["行业分类"])} / ${esc(d["细分领域"])}</p>
      <h2>${esc(d["公司名称"])}</h2>
      <div class="dialog-grid">
        ${field("展馆 / 展位", `${d["展馆"]} · ${d["展厅/展位号"]}`)}
        ${field("注册地点", d["注册地点"])}
        ${field("主营业务", d["主营业务信息"], true)}
        ${field("投资 / 股东信息", d["投资/股东信息"], true)}
        ${d.__financingKind ? field("资本状态", financingLabels[d.__financingKind]) : ""}
        ${field("最新融资轮次", d["最新融资轮次"], true)}
      </div>
    </div>`;
    $("#companyDialog").showModal();
  }

  const field = (label, value, wide = false) => `<div class="dialog-field ${wide ? "wide" : ""}"><span>${label}</span><p>${esc(value || "暂无信息")}</p></div>`;

  categories.forEach(v => $("#categoryFilter")?.insertAdjacentHTML("beforeend", `<option value="${esc(v)}">${esc(v)}</option>`));
  subCategories.forEach(v => $("#subCategoryFilter")?.insertAdjacentHTML("beforeend", `<option value="${esc(v)}">${esc(v)}</option>`));
  cities.forEach(v => $("#cityFilter")?.insertAdjacentHTML("beforeend", `<option value="${esc(v)}">${esc(v)}</option>`));
  Object.entries(financingLabels).forEach(([value, label]) =>
    $("#financingFilter")?.insertAdjacentHTML("beforeend", `<option value="${value}">${esc(label)}</option>`)
  );
  if ($("#companyGrid") && requestedSubCategory && subCategories.includes(requestedSubCategory)) {
    const category = categories.includes(requestedCategory) ? requestedCategory : sourceRows.find(d => d["细分领域"] === requestedSubCategory)?.["行业分类"];
    const matchingSubCategories = [...new Set(sourceRows.filter(d => !category || d["行业分类"] === category).map(d => d["细分领域"]))];
    if (category) $("#categoryFilter").value = category;
    $("#subCategoryFilter").innerHTML = `<option value="">全部细分领域</option>${matchingSubCategories.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("")}`;
    $("#subCategoryFilter").value = requestedSubCategory;
    filtered = sourceRows.filter(d => (!category || d["行业分类"] === category) && d["细分领域"] === requestedSubCategory);
    pageSize = Math.max(18, filtered.length);
    $("#directoryTitle").textContent = requestedSubCategory;
    $("#directoryDescription").textContent = `${category ? `${category} / ` : ""}${filtered.length} 家参展机构`;
  }
  if (isListedPage) {
    const direct = mergedListedRows.filter(d => d.__listedKind === "listed-direct").length;
    const parent = mergedListedRows.length - direct;
    $("#listedTotal").textContent = mergedListedRows.length;
    $("#listedDirect").textContent = direct;
    $("#listedParent").textContent = parent;
    $("#resultCount").textContent = mergedListedRows.length;
  }
  renderIndustries();
  renderIndustryMaps();
  renderSubIndustries();
  renderVenueAtlas();
  renderVenueShowcase();
  renderEcosystem();
  renderGeography();
  renderCityIndustryMatrix();
  renderCapitalNetwork();
  renderCompanies();
  animateCount();
  animateImpactCounts();
  startHeroOrbit();
  startParticleField();

  $("#searchInput")?.addEventListener("input", applyFilters);
  $("#categoryFilter")?.addEventListener("change", () => {
    const category = $("#categoryFilter").value;
    const options = category
      ? [...new Set(sourceRows.filter(d => d["行业分类"] === category).map(d => d["细分领域"]))]
      : subCategories;
    $("#subCategoryFilter").innerHTML = `<option value="">全部细分领域</option>${options.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("")}`;
    applyFilters();
  });
  $("#subCategoryFilter")?.addEventListener("change", applyFilters);
  $("#cityFilter")?.addEventListener("change", applyFilters);
  $("#financingFilter")?.addEventListener("change", applyFilters);
  $("#clearFilters")?.addEventListener("click", () => {
    $("#searchInput").value = "";
    $("#categoryFilter").value = "";
    $("#subCategoryFilter").innerHTML = `<option value="">全部细分领域</option>${subCategories.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("")}`;
    $("#cityFilter").value = "";
    if ($("#financingFilter")) $("#financingFilter").value = "";
    applyFilters();
  });
  $("#loadMore")?.addEventListener("click", () => { pageSize += 18; renderCompanies(); });
  $("#venueList")?.addEventListener("click", event => {
    const button = event.target.closest("[data-venue]");
    if (button) showVenue(button.dataset.venue);
  });
  $("#ecosystemGraph")?.addEventListener("click", event => {
    const node = event.target.closest("[data-id]");
    if (node) openCompany(node.dataset.id);
  });
  $("#subIndustryGroups")?.addEventListener("click", e => {
    const item = e.target.closest("[data-subcategory]");
    if (!item) return;
    $("#categoryFilter").value = item.dataset.parentCategory;
    $("#categoryFilter").dispatchEvent(new Event("change"));
    $("#subCategoryFilter").value = item.dataset.subcategory;
    applyFilters();
    $("#directory").scrollIntoView({ behavior: "smooth" });
  });
  $("#companyGrid")?.addEventListener("click", e => {
    const card = e.target.closest("[data-id]");
    if (card) openCompany(card.dataset.id);
  });
  $$(".view-toggle button").forEach(button => button.addEventListener("click", () => {
    $$(".view-toggle button").forEach(b => b.classList.toggle("active", b === button));
    $("#companyGrid").classList.toggle("list", button.dataset.view === "list");
  }));
  $(".dialog-close")?.addEventListener("click", () => $("#companyDialog").close());
  $("#companyDialog")?.addEventListener("click", e => { if (e.target === $("#companyDialog")) $("#companyDialog").close(); });
  window.addEventListener("scroll", () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    $(".progress span").style.width = `${max ? scrollY / max * 100 : 0}%`;
  }, { passive: true });
})();
