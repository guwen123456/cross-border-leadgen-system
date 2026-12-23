(function () {
  const state = { entities: [], selected: null, globe: null };

  const $ = function (id) { return document.getElementById(id); };

  function fmt(value) {
    return value ? String(value) : "暂无数据";
  }

  async function api(path, options) {
    const response = await fetch(path, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "请求失败");
    return data;
  }

  function setLog(text) {
    $("cmdLog").textContent = text;
  }

  function renderStatus(status) {
    const counts = status.counts || {};
    $("statEntities").textContent = counts.entities ? String(counts.entities) : "暂无数据";
    $("statSignals").textContent = counts.signals ? String(counts.signals) : "暂无数据";
    $("statMapped").textContent = counts.mapped ? String(counts.mapped) : "暂无数据";
    const runs = status.runs || [];
    const latest = runs.map(function (r) { return r.finished_at; }).filter(Boolean).sort().pop();
    $("statFetched").textContent = latest || "暂无数据";
    $("emptyGlobe").classList.toggle("hidden", !!counts.entities);
  }

  function renderRecommendations(payload) {
    const box = $("recommendList");
    const items = payload.items || [];
    $("recMeta").textContent = items.length ? ("证据完整的前 " + items.length + " 个") : "暂无数据";
    if (!items.length) {
      box.className = "list empty";
      box.textContent = payload.empty_reason || "暂无数据";
      return;
    }
    box.className = "list";
    box.innerHTML = items.map(function (item, idx) {
      return '<div class="item" data-id="' + item.entity_id + '"><b>' + (idx + 1) + ". " + escapeHtml(item.name) +
        '</b><small>' + escapeHtml(item.country_code || "国家暂无数据") + " · 推断分 " + item.score +
        "/100 · " + escapeHtml(item.why) + "</small></div>";
    }).join("");
    box.querySelectorAll(".item").forEach(function (el) {
      el.addEventListener("click", function () { selectEntity(el.dataset.id); });
    });
  }

  function renderSignals(items) {
    const box = $("signalList");
    if (!items.length) {
      box.className = "list empty";
      box.textContent = "暂无数据";
      return;
    }
    box.className = "list";
    box.innerHTML = items.slice(0, 20).map(function (item) {
      return '<div class="item" data-id="' + item.entity_id + '"><b>' + escapeHtml(item.title) +
        '</b><small>发布 ' + fmt(item.published_at) + " · 采集 " + fmt(item.fetched_at) +
        ' · <a href="' + item.source_url + '" target="_blank" rel="noopener">原始公告</a></small></div>';
    }).join("");
    box.querySelectorAll(".item").forEach(function (el) {
      el.addEventListener("click", function () { selectEntity(el.dataset.id); });
    });
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderDossier(entity) {
    const box = $("dossier");
    if (!entity) {
      box.className = "dossier empty";
      box.textContent = "在地球或推荐列表中选择一个对象。没有采集结果时不会生成虚构客户。";
      $("entityKind").textContent = "未选择";
      return;
    }
    $("entityKind").textContent = entity.kind === "public_buyer" ? "公共采购方" : "公开企业档案";
    const facts = entity.facts || [];
    const signals = entity.signals || [];
    const score = entity.score || {};
    box.className = "dossier";
    box.innerHTML =
      "<h3>" + escapeHtml(entity.name) + "</h3>" +
      '<div class="meta">' + escapeHtml(entity.country_code || "国家暂无数据") +
      " · 定位精度 " + escapeHtml(entity.location_precision || "暂无数据") +
      (entity.website ? ' · <a href="' + entity.website + '" target="_blank" rel="noopener">官网</a>' : " · 官网暂无数据") +
      "</div>" +
      '<div class="scorebox"><div><span class="tag">推断</span>匹配分 ' + fmt(score.score) +
      '/100</div><div>' + escapeHtml(score.disclaimer || "") + "</div></div>" +
      '<div class="actions">' +
      '<button type="button" id="investigateBtn">深度调查</button>' +
      '<button type="button" id="draftBtn">生成开发信草稿</button>' +
      "</div>" +
      "<div><b>采购需求</b><div class=\"meta\">" + escapeHtml(entity.procurement_need || "暂无数据") + "</div></div>" +
      "<div><b>公开信号</b></div>" +
      (signals.length ? signals.map(function (s) {
        const noticeNo = (s.extra && s.extra.publication_number) ? (" · 公告 " + s.extra.publication_number) : "";
        return '<div class="fact-row"><span class="tag fact">事实</span>' + escapeHtml(s.title) +
          '<div class="src">发布 ' + fmt(s.published_at) + " · 截止 " + fmt(s.deadline_at) + noticeNo +
          ' · 采集 ' + fmt(s.fetched_at) + ' · <a href="' + s.source_url + '" target="_blank" rel="noopener">公告页</a>' +
          (s.extra && s.extra.xml_url ? ' · <a href="' + s.extra.xml_url + '" target="_blank" rel="noopener">XML 原文</a>' : "") +
          "</div></div>";
      }).join("") : '<div class="meta">暂无数据</div>') +
      "<div><b>证据</b></div>" +
      (facts.length ? facts.map(function (f) {
        const tag = f.kind === "inference" ? "推断" : "事实";
        const cls = f.kind === "inference" ? "tag" : "tag fact";
        return '<div class="fact-row"><span class="' + cls + '">' + tag + "</span>" +
          escapeHtml(f.field) + "： " + escapeHtml(f.value) +
          '<div class="src">' + escapeHtml(f.source_name) + " · 发布 " + fmt(f.published_at) +
          " · 采集 " + fmt(f.fetched_at) +
          (f.source_url ? ' · <a href="' + f.source_url + '" target="_blank" rel="noopener">来源</a>' : "") +
          (f.excerpt ? "<br>" + escapeHtml(f.excerpt) : "") +
          "</div></div>";
      }).join("") : '<div class="meta">暂无数据</div>') +
      '<div id="draftBox"></div>';

    $("investigateBtn").onclick = async function () {
      setLog("正在调查 " + entity.name + " 的公开信息…");
      const result = await api("/api/entities/" + encodeURIComponent(entity.id) + "/investigate", { method: "POST" });
      renderDossier(result.entity);
      setLog("调查完成。未公开的采购需求保持「暂无数据」。");
    };
    $("draftBtn").onclick = async function () {
      const draft = await api("/api/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity_id: entity.id }),
      });
      const boxDraft = $("draftBox");
      if (!draft.ok) {
        boxDraft.innerHTML = '<div class="meta">' + escapeHtml(draft.error) + "</div>";
        return;
      }
      boxDraft.innerHTML = '<div class="draft">' + escapeHtml(draft.body) + "</div><div class=\"meta\">" +
        escapeHtml(draft.disclaimer) + ' · 钩子来源 <a href="' + draft.hook.source_url +
        '" target="_blank" rel="noopener">原文</a></div>';
    };
  }

  async function selectEntity(id) {
    const entity = await api("/api/entities/" + encodeURIComponent(id));
    state.selected = entity;
    renderDossier(entity);
    if (state.globe) state.globe.select(id);
  }

  async function refresh() {
    const status = await api("/api/status");
    renderStatus(status);
    const entities = await api("/api/entities");
    state.entities = entities.items || [];
    if (state.globe) state.globe.setEntities(state.entities);
    const recs = await api("/api/recommendations");
    renderRecommendations(recs);
    const signals = await api("/api/signals?open=1");
    renderSignals(signals.items || []);
  }

  async function ingest() {
    $("ingestBtn").disabled = true;
    setLog("正在采集 Wikidata 与 TED 公开数据…");
    try {
      const result = await api("/api/ingest", { method: "POST" });
      const summary = (result.results || []).map(function (r) {
        return r.source + " " + r.status + " " + r.records;
      }).join("；");
      setLog("采集完成：" + summary);
      await refresh();
    } catch (err) {
      setLog("采集失败：" + err.message);
    } finally {
      $("ingestBtn").disabled = false;
    }
  }

  function boot() {
    state.globe = new IntelGlobe($("globe"));
    state.globe.onSelect = function (entity) { selectEntity(entity.id); };
    $("ingestBtn").onclick = ingest;
    $("cmdForm").addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const text = $("cmdInput").value.trim();
      if (!text) return;
      setLog("执行中…");
      try {
        const result = await api("/api/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: text }),
        });
        setLog(result.reply || "完成");
        await refresh();
        if (result.action === "investigate" && result.data && result.data.id) {
          renderDossier(result.data);
          state.globe.select(result.data.id);
        }
        if (result.action === "outreach" && result.data && result.data.ok) {
          await selectEntity(result.data.entity_id);
        }
        if (result.action === "select" && result.data && result.data.id) {
          renderDossier(result.data);
          state.globe.select(result.data.id);
        }
        if (result.action === "list" && result.filter && result.filter.country && state.globe) {
          state.globe.setEntities((result.data || []));
        }
      } catch (err) {
        setLog(err.message);
      }
    });
    refresh().catch(function (err) { setLog(err.message); });
  }

  boot();
})();
