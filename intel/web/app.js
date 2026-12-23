(function () {
  const state = { entities: [], selected: null, globe: null, recommendations: null };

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

  function renderRecommendations(payload, meta) {
    const box = $("recommendList");
    const items = payload.items || [];
    state.recommendations = payload;
    $("recMeta").textContent = meta || (items.length ? ("证据完整的前 " + items.length + " 个") : "暂无数据");
    if (!items.length) {
      box.className = "list empty";
      box.textContent = payload.empty_reason || "暂无数据";
      return;
    }
    box.className = "list";
    box.innerHTML = items.map(function (item, idx) {
      const evidenceRows = (item.evidence || []).filter(function (row) { return row.source_url; });
      const evidence = evidenceRows.filter(function (row) { return row.field === "public_tender"; })[0] ||
        evidenceRows.filter(function (row) { return row.field === "description" || row.field === "website"; })[0] ||
        evidenceRows[0];
      const evidenceHtml = evidence
        ? '<small class="evidence"><a href="' + evidence.source_url + '" target="_blank" rel="noopener">来源</a>' +
          " · 证据：" + escapeHtml(evidence.subject || evidence.value) +
          " · 发布 " + fmt(evidence.published_at) + " · 采集 " + fmt(evidence.fetched_at) + "</small>"
        : "<small>证据暂无数据</small>";
      return '<div class="item" data-id="' + item.entity_id + '"><b>' + (idx + 1) + ". " + escapeHtml(item.name) +
        '</b><small class="why">' + escapeHtml(item.country_code || "国家暂无数据") +
        (item.score == null ? " · 未进入今日推荐排序" : (" · 推断分 " + item.score + "/100")) +
        " · " + escapeHtml(item.why) + "</small>" + evidenceHtml + "</div>";
    }).join("");
    box.querySelectorAll(".item").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        if (ev.target && ev.target.tagName === "A") return;
        selectEntity(el.dataset.id);
      });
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
      const classified = item.classification || {};
      const relevanceLabel = classified.relevance === "headphone" ? "主标的含耳机"
        : classified.relevance === "audio" ? "主标的为音频/视听"
        : classified.relevance === "secondary" ? "音频编码仅见于标段"
        : "主标的待核对";
      const noticeNo = item.extra && item.extra.publication_number ? ("公告 " + item.extra.publication_number + " · ") : "";
      return '<div class="item" data-id="' + item.entity_id + '"><b>' + escapeHtml(item.title) +
        '</b><small>' + noticeNo + "主标的 " + fmt(classified.subject) + " · " + relevanceLabel +
        ' · <a href="' + item.source_url + '" target="_blank" rel="noopener">原始公告</a>' +
        " · 发布 " + fmt(item.published_at) + " · 采集 " + fmt(item.fetched_at) + "</small></div>";
    }).join("");
    box.querySelectorAll(".item").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        if (ev.target && ev.target.tagName === "A") return;
        selectEntity(el.dataset.id);
      });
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
      ((score.basis || []).length ? '<div class="meta">' + score.basis.map(escapeHtml).join("<br>") + "</div>" : "") +
      '<div class="actions">' +
      '<button type="button" id="investigateBtn">深度调查</button>' +
      '<button type="button" id="draftBtn">生成开发信草稿</button>' +
      "</div>" +
      "<div><b>采购需求</b><div class=\"meta\">" + escapeHtml(entity.procurement_need || "暂无数据") + "</div></div>" +
      "<div><b>公开信号</b></div>" +
      (signals.length ? signals.map(function (s) {
        const noticeNo = (s.extra && s.extra.publication_number) ? (" · 公告 " + s.extra.publication_number) : "";
        const classified = s.classification || {};
        return '<div class="fact-row"><span class="tag fact">事实</span>' + escapeHtml(s.title) +
          '<div class="src">主标的 ' + fmt(classified.subject) + " · 发布 " + fmt(s.published_at) + " · 截止 " + fmt(s.deadline_at) + noticeNo +
          ' · 采集 ' + fmt(s.fetched_at) + ' · <a href="' + s.source_url + '" target="_blank" rel="noopener">公告页</a>' +
          (s.extra && s.extra.xml_url ? ' · <a href="' + s.extra.xml_url + '" target="_blank" rel="noopener">XML 原文</a>' : "") +
          "</div></div>";
      }).join("") : '<div class="meta">暂无数据</div>') +
      "<div><b>证据</b></div>" +
      (facts.length ? facts.map(function (f) {
        const systemMark = f.kind === "system" || f.source_name === "system";
        const tag = systemMark ? "系统标注" : (f.kind === "inference" ? "推断" : "事实");
        const cls = systemMark || f.kind === "inference" ? "tag" : "tag fact";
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
        $("cmdInput").value = "";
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
          const country = result.filter.country;
          state.globe.setEntities(result.data || []);
          const filtered = ((state.recommendations && state.recommendations.items) || []).filter(function (item) {
            return item.country_code === country;
          });
          if (filtered.length) {
            renderRecommendations({ items: filtered }, country + " · 今日推荐中的 " + filtered.length + " 个");
          } else {
            renderRecommendations({
              items: (result.data || []).slice(0, 10).map(function (entity) {
                return {
                  entity_id: entity.id,
                  name: entity.name,
                  country_code: entity.country_code,
                  score: null,
                  why: "该国对象不在今日前 10 名中，以下为已采集档案，不是新的排名结论。",
                  evidence: (entity.source_url || entity.website) ? [{
                    field: "source",
                    value: entity.website || entity.name,
                    source_url: entity.source_url || entity.website,
                    published_at: null,
                    fetched_at: entity.updated_at,
                  }] : [],
                };
              }),
            }, country + " · 已采集对象");
          }
          setLog((result.reply || "完成") + " 地球和列表已只显示该国对象。输入「今日推荐」可恢复完整名单。");
        }
      } catch (err) {
        setLog(err.message);
      }
    });
    refresh().catch(function (err) { setLog(err.message); });
  }

  boot();
})();
