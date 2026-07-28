(() => {
  const source = window.WAIC_DATA?.exhibitors;
  if (!source?.length) return;

  const headers = source[0];
  const rawRows = source.slice(1).map(row => Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ""])));
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);

  const stages = [
    { key: "undisclosed", label: "未披露", short: "未披露", color: "#6d28d9" },
    { key: "angel", label: "天使 / 种子", short: "天使", color: "#7c3aed" },
    { key: "a", label: "A 轮", short: "A轮", color: "#8b5cf6" },
    { key: "bc", label: "B / C 轮+", short: "B/C轮", color: "#9333ea" },
    { key: "strategic", label: "战略融资", short: "战略", color: "#a855f7" },
    { key: "listed", label: "上市", short: "上市", color: "#c084fc" }
  ];

  const listedKind = value => {
    const text = String(value || "");
    if (!/上市/.test(text) || /非上市|未上市|拟上市|上市辅导|上市申请|多家控股上市公司|旗下有.*上市公司|旗下上市公司/.test(text)) return "";
    if (/母公司|最终母公司|控股股东.*上市|隶属已上市|上市公司.*(?:子公司|体系|控股链)|旗下.*上市|集团.*未整体上市|本主体为其子公司|中国子公司/.test(text)) return "listed-parent";
    return /已上市|上市[:：\(（]/.test(text) ? "listed-direct" : "";
  };

  const getStage = value => {
    const text = String(value || "");
    if (listedKind(text)) return "listed";
    if (/战略融资|战略投资|战略增资|战略轮|产业投资|股权投资|国资平台出资|入股|增资/.test(text)) return "strategic";
    if (/(?:D|E|F|C\+*|C轮|B\+*|B\d*轮|Series B|Pre-B)/i.test(text)) return "bc";
    if (/(?:A\+*|A\d*轮|A轮|Series A|Pre-A|Pre-IPO|IPO前)/i.test(text)) return "a";
    if (/天使|种子|早期|孵化|Seed/i.test(text)) return "angel";
    return "undisclosed";
  };

  const stageOrder = ["undisclosed", "angel", "a", "bc", "strategic", "listed"];
  const companies = [...rawRows.reduce((map, row) => {
    const name = String(row["公司名称"]).trim();
    if (!name) return map;
    if (!map.has(name)) map.set(name, { ...row, entries: [] });
    map.get(name).entries.push(row);
    return map;
  }, new Map()).values()].map(row => ({
    ...row,
    stage: row.entries
      .map(entry => getStage(entry["最新融资轮次"]))
      .sort((a, b) => stageOrder.indexOf(b) - stageOrder.indexOf(a))[0],
    city: String(row["注册地点"] || "其他").split(/[·,，/]/)[0].trim() || "其他"
  }));

  const state = { dimension: "industry", scope: "全部行业", view: "ladder" };
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const chart = $("#chart");
  const tooltip = $("#tooltip");
  const dialog = $("#companyDialog");

  const tally = (items, getter) => Object.entries(items.reduce((acc, item) => {
    const key = getter(item);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);

  const industries = tally(companies, d => d["行业分类"]).map(([name]) => name);
  const isValidCity = name => name && !/信息待补充|待补充|未披露|未知/.test(name);
  const cities = tally(companies, d => d.city)
    .filter(([name, count]) => isValidCity(name) && count >= 3)
    .map(([name]) => name);
  const stageOf = key => stages.find(stage => stage.key === key);
  const pct = (n, total) => total ? Math.round(n / total * 100) : 0;
  const listedCompanies = companies.filter(company => company.stage === "listed").map(company => ({
    ...company,
    listedStatus: company.entries.some(entry => listedKind(entry["最新融资轮次"]) === "listed-direct")
      ? "listed-direct"
      : "listed-parent"
  }));
  const listedState = { filtered: [...listedCompanies] };

  function getFiltered() {
    if (state.dimension === "industry" && state.scope !== "全部行业") return companies.filter(d => d["行业分类"] === state.scope);
    if (state.dimension === "city" && state.scope !== "全部城市") return companies.filter(d => d.city === state.scope);
    return companies;
  }

  function setOptions() {
    const options = state.dimension === "industry" ? ["全部行业", ...industries] : ["全部城市", ...cities];
    $("#scopeLabel").textContent = state.dimension === "industry" ? "行业范围" : "城市范围";
    $("#scopeSelect").innerHTML = options.map(value => `<option value="${esc(value)}">${esc(value)}</option>`).join("");
    $("#scopeSelect").value = state.scope;
  }

  function renderHero() {
    const early = companies.filter(d => ["angel", "a"].includes(d.stage)).length;
    const listed = companies.filter(d => d.stage === "listed").length;
    const known = companies.filter(d => d.stage !== "undisclosed").length;
    const embodied = companies.filter(d => /机器人|具身/.test(`${d["行业分类"]}${d["细分领域"]}`));
    $("#heroStats").innerHTML = [
      ["样本企业", companies.length, "去重后的参展企业"],
      ["阶段可识别", `${pct(known, companies.length)}%`, `${known} 家有公开资本线索`],
      ["早期企业", `${pct(early, companies.length)}%`, "天使 / 种子 / A 轮"],
      ["具身智能样本", embodied.length, "机器人与具身相关企业"]
    ].map(([label, value, note]) => `<article class="hero-stat"><span>${label}</span><strong>${value}</strong><p>${note}</p></article>`).join("");
  }

  function renderLegend() {
    $("#legend").innerHTML = stages.map(stage => `<span><i style="--dot:${stage.color}"></i>${stage.short}</span>`).join("");
  }

  function renderLadder(items) {
    const grouped = Object.fromEntries(stages.map(stage => [stage.key, items.filter(d => d.stage === stage.key)]));
    const maxDots = innerWidth < 600 ? 62 : innerWidth < 1000 ? 95 : 150;
    chart.innerHTML = `<div class="ladder">${stages.map((stage, index) => {
      const rows = grouped[stage.key];
      const shown = rows.slice(0, maxDots);
      return `<article class="step" data-index="${String(index + 1).padStart(2, "0")}" style="--height:${47 + index * 9.4}%;--stage-color:${stage.color}">
        <header class="step-head"><span>STAGE ${String(index + 1).padStart(2, "0")}</span><h3>${stage.label}</h3><b>${rows.length}</b></header>
        <div class="dots">${shown.map(company => `<button class="company-dot" data-company="${esc(company["公司名称"])}" aria-label="${esc(company["公司名称"])}，${stage.label}"></button>`).join("")}</div>
        ${rows.length > shown.length ? `<span class="step-overflow">+${rows.length - shown.length} MORE</span>` : ""}
      </article>`;
    }).join("")}</div>`;
    bindDots();
  }

  function comparisonGroups() {
    const getter = state.dimension === "industry" ? d => d["行业分类"] : d => d.city;
    return tally(companies, getter)
      .filter(([name, count]) => (state.dimension === "industry" || isValidCity(name)) && count >= (state.dimension === "industry" ? 8 : 4))
      .slice(0, 12);
  }

  function renderRiver() {
    const getter = state.dimension === "industry" ? d => d["行业分类"] : d => d.city;
    const groups = comparisonGroups();
    chart.innerHTML = `<div class="river-view">
      <div class="river-head"><span>${state.dimension === "industry" ? "行业" : "城市"} / 企业数</span><div class="river-labels">${stages.map(s => `<span>${s.short}</span>`).join("")}</div></div>
      ${groups.map(([name, count]) => {
        const rows = companies.filter(d => getter(d) === name);
        const parts = stages.map(stage => ({ stage, count: rows.filter(d => d.stage === stage.key).length }));
        return `<article class="river-row">
          <div class="river-name"><strong>${esc(name)}</strong><span>N = ${count}</span></div>
          <div class="river-flow">${parts.map(part => `<div class="river-segment" data-river="${esc(name)}|${part.stage.key}|${part.count}" style="width:${part.count / count * 100}%;--stage-color:${part.stage.color}">${part.count / count > .08 ? `<span>${pct(part.count, count)}%</span>` : ""}</div>`).join("")}</div>
        </article>`;
      }).join("")}
    </div>`;
    $$(".river-segment").forEach(segment => {
      segment.addEventListener("pointerenter", event => {
        const [name, stageKey, count] = segment.dataset.river.split("|");
        showTooltip(event, `<b>${esc(name)}</b>${stageOf(stageKey).label} · ${count} 家`);
      });
      segment.addEventListener("pointermove", moveTooltip);
      segment.addEventListener("pointerleave", hideTooltip);
    });
  }

  function showTooltip(event, html) {
    tooltip.innerHTML = html;
    tooltip.classList.add("show");
    moveTooltip(event);
  }
  function moveTooltip(event) {
    const x = Math.min(innerWidth - 270, event.clientX + 12);
    const y = Math.min(innerHeight - 100, event.clientY + 12);
    tooltip.style.left = `${Math.max(8, x)}px`;
    tooltip.style.top = `${Math.max(8, y)}px`;
  }
  function hideTooltip() { tooltip.classList.remove("show"); }

  function bindDots() {
    $$(".company-dot").forEach(dot => {
      const company = companies.find(d => d["公司名称"] === dot.dataset.company);
      dot.addEventListener("pointerenter", event => showTooltip(event, `<b>${esc(company["公司名称"])}</b>${esc(stageOf(company.stage).label)} · ${esc(company.city)}`));
      dot.addEventListener("pointermove", moveTooltip);
      dot.addEventListener("pointerleave", hideTooltip);
      dot.addEventListener("click", () => openCompany(company));
    });
  }

  function openCompany(company) {
    $("#dialogBody").innerHTML = `
      <span class="dialog-stage">${stageOf(company.stage).label.toUpperCase()} / ${esc(company["行业分类"])}</span>
      <h2>${esc(company["公司名称"])}</h2>
      <dl>
        <div><dt>细分领域</dt><dd>${esc(company["细分领域"])}</dd></div>
        <div><dt>注册地点</dt><dd>${esc(company["注册地点"] || "未披露")}</dd></div>
        <div><dt>融资信息</dt><dd>${esc(company["最新融资轮次"] || "未公开披露")}</dd></div>
        <div><dt>主营业务</dt><dd>${esc(company["主营业务信息"] || "未披露")}</dd></div>
      </dl>`;
    dialog.showModal();
  }

  function setupListedDirectory() {
    const industrySelect = $("#listedIndustry");
    const fieldSelect = $("#listedField");
    const citySelect = $("#listedCity");
    const fields = tally(listedCompanies, company => company["细分领域"]).map(([name]) => name);
    const listedCities = tally(listedCompanies, company => company.city).map(([name]) => name).filter(isValidCity);
    industrySelect.insertAdjacentHTML("beforeend", industries.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join(""));
    fieldSelect.insertAdjacentHTML("beforeend", fields.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join(""));
    citySelect.insertAdjacentHTML("beforeend", listedCities.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join(""));

    const renderDirectory = () => {
      const hasActiveFilters = Boolean(
        $("#listedSearch").value.trim() || industrySelect.value || fieldSelect.value ||
        citySelect.value || $("#listedStatus").value
      );
      const visibleCompanies = hasActiveFilters ? listedState.filtered : listedState.filtered.slice(0, 6);
      $(".listed-result-meta").innerHTML = hasActiveFilters
        ? `筛选结果 <strong id="listedResultCount">${listedState.filtered.length}</strong> 家`
        : `默认展示 <strong id="listedResultCount">${visibleCompanies.length}</strong> 家，共 ${listedCompanies.length} 家；搜索或筛选可查看其余企业`;
      $("#listedCompanyGrid").innerHTML = visibleCompanies.map(company => `
        <button class="listed-company-card" type="button" data-listed-company="${esc(company["公司名称"])}">
          <span class="listed-card-code">${company.listedStatus === "listed-direct" ? "PUBLIC" : "SUBSIDIARY"}</span>
          <h3>${esc(company["公司名称"])}</h3>
          <p>${esc(company["主营业务信息"] || "暂无业务信息")}</p>
          <div><span>${company.listedStatus === "listed-direct" ? "直接上市" : "上市公司旗下"}</span><span>${esc(company["细分领域"])}</span><span>${esc(company.city)}</span></div>
          <b>↗</b>
        </button>`).join("");
      $("#listedEmpty").hidden = listedState.filtered.length !== 0;
      $("#listedCompanyGrid").hidden = listedState.filtered.length === 0;
    };
    const applyDirectoryFilters = () => {
      const query = $("#listedSearch").value.trim().toLowerCase();
      const industry = industrySelect.value;
      const field = fieldSelect.value;
      const city = citySelect.value;
      const status = $("#listedStatus").value;
      listedState.filtered = listedCompanies.filter(company => {
        const searchable = [
          company["公司名称"], company["主营业务信息"], company["最新融资轮次"],
          company["投资/股东信息"], company["细分领域"], company.city
        ].join(" ").toLowerCase();
        return (!query || searchable.includes(query)) &&
          (!industry || company["行业分类"] === industry) &&
          (!field || company["细分领域"] === field) &&
          (!city || company.city === city) &&
          (!status || company.listedStatus === status);
      });
      renderDirectory();
    };
    industrySelect.addEventListener("change", () => {
      const validFields = industrySelect.value
        ? tally(listedCompanies.filter(company => company["行业分类"] === industrySelect.value), company => company["细分领域"]).map(([name]) => name)
        : fields;
      fieldSelect.innerHTML = `<option value="">全部细分领域</option>${validFields.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join("")}`;
      applyDirectoryFilters();
    });
    ["#listedSearch", "#listedField", "#listedCity", "#listedStatus"].forEach(selector => {
      $(selector).addEventListener(selector === "#listedSearch" ? "input" : "change", applyDirectoryFilters);
    });
    $("#listedReset").addEventListener("click", () => {
      $("#listedSearch").value = "";
      industrySelect.value = "";
      fieldSelect.innerHTML = `<option value="">全部细分领域</option>${fields.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join("")}`;
      fieldSelect.value = "";
      citySelect.value = "";
      $("#listedStatus").value = "";
      applyDirectoryFilters();
    });
    $("#listedCompanyGrid").addEventListener("click", event => {
      const card = event.target.closest("[data-listed-company]");
      if (!card) return;
      const company = listedCompanies.find(item => item["公司名称"] === card.dataset.listedCompany);
      if (company) openCompany(company);
    });
    renderDirectory();
  }

  function updateActiveControls() {
    $$("#dimensionTabs button").forEach(button => button.classList.toggle("active", button.dataset.dimension === state.dimension));
    $$("#viewTabs button").forEach(button => button.classList.toggle("active", button.dataset.view === state.view));
  }

  function render() {
    const items = getFiltered();
    $("#resultCount").textContent = items.length;
    state.view === "ladder" ? renderLadder(items) : renderRiver();
  }

  $("#dimensionTabs").addEventListener("click", event => {
    const button = event.target.closest("button[data-dimension]");
    if (!button) return;
    state.dimension = button.dataset.dimension;
    state.scope = state.dimension === "industry" ? "全部行业" : "全部城市";
    setOptions();
    updateActiveControls();
    render();
  });
  $("#scopeSelect").addEventListener("change", event => { state.scope = event.target.value; render(); });
  $("#viewTabs").addEventListener("click", event => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    state.view = button.dataset.view;
    updateActiveControls();
    render();
  });
  $("#resetButton").addEventListener("click", () => {
    Object.assign(state, { dimension: "industry", scope: "全部行业", view: "ladder" });
    setOptions(); updateActiveControls(); render();
  });
  $(".dialog-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });

  renderHero();
  renderLegend();
  setOptions();
  setupListedDirectory();
  render();
})();
