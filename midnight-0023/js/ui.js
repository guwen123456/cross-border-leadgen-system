(function (g) {
  const E = g.Engine;
  const D = E.D;
  const $ = (id) => document.getElementById(id);
  const view = $("view");
  const screen = $("screen");

  const APPS = [
    { id: "sms", name: "信息", ico: "💬", bg: "#34c759" },
    { id: "chat", name: "渡", ico: "🫧", bg: "#64d2ff" },
    { id: "phone", name: "电话", ico: "📞", bg: "#30d158" },
    { id: "photos", name: "相册", ico: "🖼", bg: "#ffd60a" },
    { id: "notes", name: "备忘录", ico: "📝", bg: "#ffd60a" },
    { id: "browser", name: "野渡", ico: "🧭", bg: "#0a84ff" },
    { id: "map", name: "地图", ico: "🗺", bg: "#64d2ff" },
    { id: "cal", name: "日历", ico: "📅", bg: "#ff453a" },
    { id: "news", name: "新闻", ico: "📰", bg: "#ff375f" },
    { id: "social", name: "潮汐", ico: "🌊", bg: "#5e5ce6" },
    { id: "homek", name: "栖", ico: "🏠", bg: "#ff9f0a" },
    { id: "cam", name: "门镜", ico: "📷", bg: "#8e8e93" },
    { id: "recs", name: "录音", ico: "🎙", bg: "#ff453a" },
    { id: "vm", name: "留言", ico: "📼", bg: "#30d158" },
    { id: "files", name: "文件", ico: "📁", bg: "#0a84ff" },
    { id: "settings", name: "设置", ico: "⚙", bg: "#8e8e93" },
    { id: "clock", name: "时钟", ico: "⏰", bg: "#ff9f0a" },
    { id: "find", name: "查找", ico: "📍", bg: "#30d158" },
    { id: "wallet", name: "钱包", ico: "💳", bg: "#0a84ff" },
    { id: "contacts", name: "通讯录", ico: "👤", bg: "#8e8e93" }
  ];

  let pinBuf = "";
  let pinMode = "unlock";
  let pinTarget = null;
  let chatThread = null;
  let smsThread = null;
  let noteId = null;
  let contactId = null;
  let callWho = null;
  let homePage = 0;
  let toastTimer = null;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function person(id) { return D.PEOPLE[id] || { name: id, short: "?", color: "#555" }; }
  function unreadCount(id) {
    const S = E.S;
    if (id === "sms") return S.unread.sms || 0;
    if (id === "chat") return S.unread.chat || 0;
    if (id === "cam") return S.unread.cam || 0;
    if (id === "phone") return S.unread.phone || 0;
    return 0;
  }

  function svgPhoto(kind) {
    const map = {
      self: `<svg viewBox="0 0 200 200"><rect fill="#1a2030" width="200" height="200"/><circle cx="100" cy="78" r="32" fill="#2a3144"/><rect x="62" y="112" width="76" height="70" rx="20" fill="#232838"/><rect x="0" y="160" width="200" height="40" fill="#10141c"/></svg>`,
      hall: `<svg viewBox="0 0 200 200"><rect fill="#0c100e" width="200" height="200"/><rect x="70" y="20" width="60" height="120" fill="#2a241c"/><circle cx="100" cy="78" r="14" fill="#1a1a1a"/><rect x="82" y="94" width="36" height="70" rx="10" fill="#161616"/><text x="100" y="188" text-anchor="middle" fill="#6a8" font-size="10">00:22</text></svg>`,
      river: `<svg viewBox="0 0 200 200"><rect fill="#102030" width="200" height="200"/><rect y="120" width="200" height="80" fill="#1a4060"/><circle cx="78" cy="100" r="10" fill="#222"/><circle cx="112" cy="98" r="10" fill="#333"/><rect x="70" y="110" width="16" height="28" fill="#1a1a1a"/><rect x="104" y="108" width="16" height="30" fill="#222"/><text x="100" y="24" text-anchor="middle" fill="#89a" font-size="10">21:58</text></svg>`,
      wet: `<svg viewBox="0 0 200 200"><rect fill="#1a1814" width="200" height="200"/><rect x="40" y="130" width="50" height="22" rx="6" fill="#2a3340"/><rect x="100" y="128" width="50" height="24" rx="6" fill="#243040"/><ellipse cx="70" cy="160" rx="28" ry="8" fill="#1a3040" opacity=".7"/><ellipse cx="128" cy="162" rx="30" ry="8" fill="#1a3040" opacity=".7"/></svg>`,
      proto: `<svg viewBox="0 0 200 200"><rect fill="#111" width="200" height="200"/><rect x="60" y="30" width="80" height="140" rx="12" fill="#1c1c1e" stroke="#444"/><rect x="70" y="48" width="60" height="90" fill="#0a2030"/><text x="100" y="96" text-anchor="middle" fill="#6cf" font-size="11">00:23</text></svg>`,
      sis: `<svg viewBox="0 0 200 200"><rect fill="#2a2030" width="200" height="200"/><circle cx="100" cy="80" r="30" fill="#c9a"/><rect x="68" y="112" width="64" height="60" rx="18" fill="#a78"/></svg>`,
      couple: `<svg viewBox="0 0 200 200"><rect fill="#201818" width="200" height="200"/><circle cx="78" cy="84" r="22" fill="#c96"/><circle cx="122" cy="84" r="22" fill="#89a"/><rect x="58" y="110" width="40" height="50" rx="12" fill="#a74"/><rect x="104" y="110" width="40" height="50" rx="12" fill="#678"/></svg>`,
      receipt: `<svg viewBox="0 0 200 200"><rect fill="#d8d2c4" width="200" height="200"/><text x="20" y="36" fill="#333" font-size="12">埠口便利</text><text x="20" y="60" fill="#333" font-size="11">12-12 21:41</text><text x="20" y="84" fill="#333" font-size="11">香烟 26.00</text><text x="20" y="120" fill="#333" font-size="11">收银 江晚晴</text></svg>`,
      store: `<svg viewBox="0 0 200 200"><rect fill="#14120e" width="200" height="200"/><rect x="30" y="40" width="140" height="120" fill="#2a2418"/><text x="100" y="108" text-anchor="middle" fill="#a86" font-size="16">B2-12</text></svg>`,
      stair: `<svg viewBox="0 0 200 200"><rect fill="#101410" width="200" height="200"/><polygon points="20,180 100,40 180,180" fill="#1c2218"/><text x="100" y="30" text-anchor="middle" fill="#686" font-size="10">23:49</text></svg>`,
      scarf: `<svg viewBox="0 0 200 200"><rect fill="#1a2830" width="200" height="200"/><rect y="130" width="200" height="70" fill="#1a4060"/><path d="M40 120 Q80 90 120 130 Q150 150 170 120" stroke="#888" fill="none" stroke-width="8"/></svg>`,
      home: `<svg viewBox="0 0 200 200"><rect fill="#1a1c22" width="200" height="200"/><rect x="20" y="40" width="160" height="90" fill="#2a3040"/><rect x="30" y="140" width="50" height="30" fill="#333"/></svg>`
    };
    return map[kind] || map.home;
  }

  function renderStatus() {
    const S = E.S;
    const c = E.clock();
    $("st-time").textContent = c.hm;
    const sig = $("st-sig");
    sig.className = "sig s" + S.signal;
    $("st-net").textContent = S.signal === 0 ? "无服务" : (S.signal === 1 ? "E" : "5G");
    const bat = $("st-bat");
    bat.className = "bat" + (S.battery <= 20 ? " low" : "");
    bat.querySelector("b").style.width = Math.max(4, S.battery) + "%";
  }

  function renderBanner() {
    const S = E.S;
    const el = $("banner");
    const b = S.banners[S.banners.length - 1];
    if (!b || !S.unlocked || S.screen === "home" || !S.app) { el.classList.remove("show"); el.innerHTML = ""; return; }
    el.innerHTML = `<div class="note-card" data-open="${esc(b.app)}"><div class="ico" style="background:#333">${esc(b.ico)}</div><div><div class="app">${esc(b.app)}</div><div class="ttl">${esc(b.title)}</div><div class="bd">${esc(b.body)}</div></div></div>`;
    el.classList.add("show");
    el.onclick = () => {
      el.classList.remove("show");
      S.banners.pop();
      if (!S.unlocked) { pinMode = "unlock"; render(); return; }
      const map = { "信息": "sms", "渡": "chat", "门镜": "cam", "新闻": "news", "录音": "recs", "电话": "phone" };
      E.openApp(map[b.app] || "sms");
    };
    clearTimeout(renderBanner._t);
    renderBanner._t = setTimeout(() => { el.classList.remove("show"); }, 4200);
  }

  function renderCall() {
    const S = E.S;
    const el = $("call");
    const who = S.incoming || S.call;
    if (!who) { el.classList.remove("show"); el.innerHTML = ""; return; }
    const p = person(who);
    const incoming = !!S.incoming;
    el.classList.add("show");
    el.innerHTML = `<div class="who">${esc(p.name)}</div><div class="sub">${incoming ? "来电" : "通话中"} · ${esc(p.phone || "")}</div>
      <div class="acts">
        <button class="round red" data-hang>拒绝</button>
        ${incoming ? `<button class="round green" data-ans>接听</button>` : `<button class="round green" data-hang>挂断</button>`}
      </div>`;
    el.querySelector("[data-hang]").onclick = () => E.hang();
    const ans = el.querySelector("[data-ans]");
    if (ans) ans.onclick = () => E.answer();
  }

  function renderEnding() {
    const S = E.S;
    const el = $("ending");
    if (!S.ending) { el.classList.remove("show"); return; }
    el.classList.add("show");
    el.innerHTML = `<h2>${esc(S.ending.title)}</h2><p>${esc(S.ending.body)}</p>
      <div class="btns">
        <button data-re>重新开始</button>
        <button data-ld>读取存档</button>
      </div>`;
    el.querySelector("[data-re]").onclick = () => { E.restart(); pinBuf = ""; render(); };
    el.querySelector("[data-ld]").onclick = () => { E.openApp("settings"); E.S.ending = null; E.S.sub = "saves"; render(); };
  }

  function lockView() {
    const S = E.S;
    const c = E.clock();
    const notes = [];
    if (S.fired.sms0 || S.t >= 1) {
      notes.push({ app: "信息", title: "沈予安", body: "一会儿有人敲门，无论他说什么，千万不要开门。", ico: "", bg: "#34c759" });
    }
    if (S.door.line) notes.push({ app: "门镜", title: "门口", body: S.door.line, ico: "", bg: "#8e8e93" });
    if (S.loopNotice) notes.push({ app: "时钟", title: "00:23", body: "闹钟：不要开", ico: "", bg: "#111" });
    return `<div class="lock">
      <div class="lock-time"><div class="d">12月24日 星期四</div><div class="t">${c.hm}</div></div>
      <div class="lock-notes">${notes.map((n) => `<div class="note-card"><div class="ico" style="background:${n.bg}">${n.ico}</div><div><div class="app">${esc(n.app)}</div><div class="ttl">${esc(n.title)}</div><div class="bd">${esc(n.body)}</div></div></div>`).join("")}</div>
      <div class="lock-hint">向上轻扫以解锁</div>
      <div class="lock-bottom"><div class="fab" data-flash>🔦</div><div class="fab" data-cam>📷</div></div>
    </div>`;
  }

  function pinView() {
    const S = E.S;
    const dots = [0, 1, 2, 3].map((i) => `<i class="${pinBuf.length > i ? "on" : ""}"></i>`).join("");
    const keys = ["1","2","3","4","5","6","7","8","9","","0","⌫"].map((k) => {
      if (k === "") return `<div></div>`;
      if (k === "⌫") return `<button class="key fn" data-k="del">删除</button>`;
      const sub = { "2": "ABC", "3": "DEF", "4": "GHI", "5": "JKL", "6": "MNO", "7": "PQRS", "8": "TUV", "9": "WXYZ" }[k] || "";
      return `<button class="key" data-k="${k}">${k}${sub ? `<small>${sub}</small>` : ""}</button>`;
    }).join("");
    return `<div class="pinpad">
      <div class="pin-title">${pinMode === "unlock" || pinMode === "pad" ? "输入密码" : "需要密码"}</div>
      ${S.faceTried && (pinMode === "unlock" || pinMode === "pad") ? `<div class="face-fail">无法识别面容</div>` : ""}
      <div class="pin-dots">${dots}</div>
      <div class="pin-err">${S.pinFails ? "密码不正确" : ""}</div>
      <div class="keys">${keys}</div>
      <div style="text-align:center;margin-top:16px"><button class="key fn" data-k="cancel">取消</button></div>
    </div>`;
  }

  function iconHtml(a) {
    const n = unreadCount(a.id);
    return `<button class="appicon" data-app="${a.id}"><div class="ico" style="background:${a.bg}">${a.ico}${n ? `<span class="badge">${n}</span>` : ""}</div><div class="nm">${a.name}</div></button>`;
  }

  function homeView() {
    const S = E.S;
    const page1 = APPS.slice(0, 16);
    const page2 = APPS.slice(16);
    if (S.echoOpen || S.hiddenOpen) page2.push({ id: "echo", name: "余响", ico: "〰", bg: "#111" });
    const list = homePage === 0 ? page1 : page2;
    const dock = ["phone", "chat", "sms", "cam"].map((id) => APPS.find((a) => a.id === id));
    return `<div class="home">
      <div class="grid">${list.map(iconHtml).join("")}</div>
      <div class="pager"><i class="${homePage===0?"on":""}" data-pg="0"></i><i class="${homePage===1?"on":""}" data-pg="1"></i></div>
      <div class="dock">${dock.map(iconHtml).join("")}</div>
    </div>`;
  }

  function nav(title, act) {
    return `<div class="nav"><button class="back" data-back>${E.S.sub || chatThread || smsThread || noteId || contactId ? "‹ 返回" : "‹ 主屏"}</button><h1>${esc(title)}</h1><div class="act">${act || ""}</div></div>`;
  }

  function appShell(title, body, light, act) {
    return `<div class="app ${light ? "light" : ""}">${nav(title, act)}<div class="body">${body}</div></div>`;
  }

  function listThreads(kind) {
    const S = E.S;
    const src = kind === "sms" ? S.sms : S.chat;
    const ids = Object.keys(src);
    return ids.map((id) => {
      const p = person(id === "family" ? "mother" : id);
      const last = src[id][src[id].length - 1];
      const preview = last ? ((last.recalled ? "撤回了一条消息" : last.text) || "") : "";
      return `<div class="row" data-thread="${kind}:${id}"><div class="avatar" style="background:${p.color}">${esc(p.short)}</div><div class="grow"><div>${esc(p.name)}</div><div class="muted small">${esc(preview).slice(0, 28)}</div></div><div class="muted small">${esc(last ? last.t : "")}</div></div>`;
    }).join("");
  }

  function threadView(kind, id) {
    const S = E.S;
    const src = kind === "sms" ? S.sms : S.chat;
    const msgs = src[id] || [];
    const p = person(id);
    const typing = S.typing[id] === kind;
    const bubbles = msgs.map((m) => {
      if (m.recalled) return `<div class="bubble sys recalled">${esc(m.text)}</div>`;
      const cls = m.from === "me" ? "me" : "them";
      return `<div class="stamp">${esc(m.t)}</div><div class="bubble ${cls}">${esc(m.text)}</div>`;
    }).join("");
    const hints = kind === "sms"
      ? ["照片看了", "你是谁", "门外有人", "我不开门"]
      : ["你在哪", "12号晚上", "别过来"];
    return `<div class="app"><div class="nav"><button class="back" data-backthread>‹ 返回</button><h1>${esc(p.name)}</h1><button class="act" data-call="${id}">呼叫</button></div>
      <div class="chat"><div class="msgs" id="msgs">${bubbles}${typing ? `<div class="typing">对方正在输入…</div>` : ""}</div>
      <div class="kb">${hints.map((h) => `<button data-hint="${esc(h)}">${esc(h)}</button>`).join("")}</div>
      <div class="composer"><input id="inp" placeholder="信息"><button data-send>发送</button></div></div></div>`;
  }

  function photosView() {
    const S = E.S;
    if (S.photo) {
      const p = S.photos.find((x) => x.id === S.photo);
      if (!p) { S.photo = null; }
      else {
        return `<div class="photo-view"><div class="nav"><button class="back" data-closephoto>‹ 相册</button><h1>${esc(p.title)}</h1><div class="act"></div></div>
          <div class="stage">${svgPhoto(p.kind)}</div>
          <div class="meta">${esc(p.time)}<br>${esc(p.loc)}<br>${p.deleted ? "最近删除 · 剩余 29 天" : p.album}</div></div>`;
      }
    }
    const albums = ["全部", "最近删除", "人物", "截屏", "票据", "最近项目"];
    let list = S.photos;
    if (S.album === "最近删除") list = S.photos.filter((p) => p.deleted);
    else if (S.album !== "全部") list = S.photos.filter((p) => p.album === S.album && !p.deleted);
    else list = S.photos.filter((p) => !p.deleted);
    return appShell("相册", `
      <div class="seg">${albums.map((a) => `<button class="${S.album===a?"on":""}" data-album="${a}">${a}</button>`).join("")}</div>
      <div class="album-grid">${list.map((p) => `<button class="ph" data-photo="${p.id}">${svgPhoto(p.kind)}<span class="cap">${esc(p.time)}</span></button>`).join("")}</div>
    `, true);
  }

  function notesView() {
    const S = E.S;
    if (noteId === "new") {
      return `<div class="app light">${nav("新备忘录", "<button data-savenote>完成</button>")}<textarea class="note-edit" id="noteedit" placeholder="写点什么">${esc(S.playerNotes)}</textarea></div>`;
    }
    if (noteId) {
      const n = S.notes.concat(S.deletedNotes).find((x) => x.id === noteId);
      if (n) {
        E.inspectNote(n.id);
        return `<div class="app light">${nav(n.title)}<div class="pad"><div class="muted small">${esc(n.time)}</div><p style="white-space:pre-wrap;line-height:1.6">${esc(n.body)}</p></div></div>`;
      }
    }
    return appShell("备忘录", `
      <div class="row" data-note="new"><div class="grow">＋ 新建</div></div>
      ${S.notes.map((n) => `<div class="row" data-note="${n.id}"><div class="grow"><div>${esc(n.title)}</div><div class="muted small">${esc(n.body).slice(0, 24)}</div></div><div class="muted small">${esc(n.time)}</div></div>`).join("")}
      <div class="section">最近删除</div>
      ${S.deletedNotes.map((n) => `<div class="row" data-note="${n.id}"><div class="grow"><div>${esc(n.title)}</div><div class="muted small">${esc(n.body).slice(0, 24)}</div></div></div>`).join("")}
    `, true, "");
  }

  function phoneView() {
    const S = E.S;
    if (S.sub === "keypad") {
      return appShell("电话", `<div class="pad" style="text-align:center;font-size:28px;letter-spacing:.1em" id="dial">${esc(pinBuf || " ")}</div>
        <div class="keys">${["1","2","3","4","5","6","7","8","9","*","0","#"].map((k) => `<button class="key" data-dial="${k}" style="background:#1c1d24">${k}</button>`).join("")}</div>
        <div style="text-align:center;margin-top:16px"><button class="round green" data-dialcall style="margin:0 auto">呼叫</button></div>
        <div class="section">可拨：江晚晴 15000002216 · 裴照 18600004200 · 本机 13800006023</div>`);
    }
    if (S.sub === "contacts") return contactsView(true);
    const recents = D.CALLS.map((c) => {
      const p = person(c.who);
      return `<div class="row" data-callrow="${c.id}" data-call="${c.who}"><div class="avatar" style="background:${p.color}">${esc(p.short)}</div><div class="grow"><div class="${c.miss ? "danger" : ""}">${esc(p.name)}</div><div class="muted small">${c.dir === "in" ? "呼入" : "呼出"} · ${esc(c.dur)}</div></div><div class="muted small">${esc(c.time)}</div></div>`;
    }).join("");
    return appShell("电话", `<div class="seg"><button data-phonesub="recents" class="on">最近通话</button><button data-phonesub="contacts">通讯录</button><button data-phonesub="keypad">拨号</button></div>${recents}`);
  }

  function contactsView(fromPhone) {
    const rows = D.CONTACTS.map((c) => {
      const p = person(c.id);
      return `<div class="row" data-contact="${c.id}"><div class="avatar" style="background:${p.color}">${esc(p.short)}</div><div class="grow"><div>${esc(p.name)}</div><div class="muted small">${esc(c.note || p.role)}</div></div></div>`;
    }).join("");
    if (contactId) {
      const p = person(contactId);
      const c = D.CONTACTS.find((x) => x.id === contactId) || {};
      return `<div class="app">${nav(p.name)}<div class="contact-hero"><div class="avatar" style="background:${p.color}">${esc(p.short)}</div><div>${esc(p.phone)}</div><div class="muted">${esc(c.note || "")}</div></div>
        <div class="kb"><button data-call="${contactId}">呼叫</button><button data-sms="${contactId}">信息</button><button data-chat="${contactId}">渡</button></div>
        <div class="cell"><p>${contactBio(contactId)}</p></div></div>`;
    }
    return appShell("通讯录", rows);
  }

  function contactBio(id) {
    const bio = {
      yuning: "妹妹。最后通话 12月12日 21:47。",
      guwan: "在一起两年。紧急情况下她会先到。",
      mother: "林秋萍。",
      luheng: "大学同学。住梧桐里隔壁栋。",
      chen: "临川刑侦。失踪案。",
      sutang: "予宁的室友。",
      zhou: "301。很少出门。",
      han: "物业。管地下储物间。",
      gushen: "顾晚的哥哥。在回声实验室工作。",
      self: "本机号码 13800006023"
    };
    return bio[id] || "";
  }

  function browserView() {
    const S = E.S;
    if (S.browser.page && S.browser.page !== "search" && D.BROWSER_PAGES[S.browser.page]) {
      const p = D.BROWSER_PAGES[S.browser.page];
      if (S.browser.page.indexOf("missing") >= 0) E.addJiangContact();
      return appShell("野渡", `<div class="urlbar">${esc(S.browser.page)}</div><div class="page"><div class="muted small">${esc(p.title)}</div><h2>${esc(p.h)}</h2><p style="white-space:pre-wrap">${esc(p.body)}</p></div>`, false, `<button data-bhome>首页</button>`);
    }
    const hist = D.BROWSER_HISTORY.map((h) => `<div class="row" data-url="${esc(h.url)}"><div class="grow"><div>${esc(h.q)}</div><div class="muted small">${esc(h.t)} · ${esc(h.url)}</div></div></div>`).join("");
    return appShell("野渡", `<div class="composer"><input id="bq" placeholder="搜索或输入网址" value="${esc(S.browser.q)}"><button data-bsearch>前往</button></div>
      <div class="section">历史记录</div>${hist}
      <div class="row" data-url="forum.night/0023"><div class="grow"><div>夜航论坛缓存</div><div class="muted small">forum.night/0023</div></div></div>`);
  }

  function mapView() {
    const S = E.S;
    const days = Object.keys(D.MAP_DAYS);
    const pts = D.MAP_DAYS[S.mapDay] || [];
    return appShell("地图", `<div class="seg">${days.map((d) => `<button class="${S.mapDay===d?"on":""}" data-map="${esc(d)}">${esc(d)}</button>`).join("")}</div>
      <div class="map"><div class="river"></div>
        <div class="pin" style="left:62%;top:62%"></div>
        <div class="pin" style="left:28%;top:30%;background:#0a84ff"></div>
        <div class="pin" style="left:48%;top:70%;background:#ffd60a"></div>
      </div>
      <div class="legend">蓝点 梧桐里 · 红点 青石埠 · 黄点 埠口便利</div>
      ${pts.map((p) => `<div class="cell"><h3>${esc(p.t)} · ${esc(p.place)}</h3><p>${esc(p.note)}</p></div>`).join("")}`);
  }

  function newsView() {
    const S = E.S;
    const items = D.NEWS.filter((n) => !n.live || S.newsLive);
    return appShell("新闻", items.map((n) => `<div class="row" data-url="${esc(n.page)}" data-gonews="1"><div class="grow"><div class="muted small">${esc(n.src)} · ${esc(n.t)}</div><div>${esc(n.title)}</div></div></div>`).join(""));
  }

  function socialView() {
    const S = E.S;
    return appShell("潮汐", S.socialLive.map((s) => {
      const p = person(s.who);
      return `<div class="cell"><div class="row" style="padding:0;border:0"><div class="avatar" style="background:${p.color}">${esc(p.short)}</div><div class="grow"><div>${esc(p.name)}</div><div class="muted small">${esc(s.t)}</div></div></div><p style="margin-top:8px;color:inherit">${esc(s.text)}</p>${s.img ? `<div class="ph" style="margin-top:8px;border-radius:12px">${svgPhoto(s.img)}</div>` : ""}</div>`;
    }).join(""));
  }

  function calView() {
    E.inspectCal();
    return appShell("日历", D.CAL.map((c) => `<div class="cell"><h3>${esc(c.d)} · ${esc(c.title)}</h3><p>${esc(c.note)}</p></div>`).join(""), true);
  }

  function clockView() {
    const S = E.S;
    return appShell("时钟", D.ALARMS.map((a) => `<div class="row"><div class="grow"><div style="font-size:28px">${esc(a.time)}</div><div class="muted">${esc(a.label)}</div></div><div class="switch ${a.on || (a.id==="a1" && S.alarmOn) ? "on" : ""}"><i></i></div></div>`).join("") + `<div class="pad muted small">「不要开」创建时间：昨天 01:08</div>`);
  }

  function homekView() {
    const S = E.S;
    E.inspectHomeLog();
    return appShell("栖", `<div class="tiles">
      <button class="tile ${S.home.lock ? "" : "on"}" data-hk="lock"><div>门锁</div><h3>${S.home.lock ? "已锁定" : "已打开"}</h3><p>302</p></button>
      <button class="tile ${S.home.hall ? "on" : ""}" data-hk="hall"><div>楼道灯</div><h3>${S.home.hall ? "开" : "关"}</h3></button>
      <button class="tile ${S.home.living ? "on" : ""}" data-hk="living"><div>客厅灯</div><h3>${S.home.living ? "开" : "关"}</h3></button>
      <button class="tile ${S.home.dryer ? "on" : ""}" data-hk="dryer"><div>烘干</div><h3>${S.home.dryer ? "运行" : "待机"}</h3></button>
      <button class="tile" data-app="cam"><div>门镜</div><h3>查看</h3></button>
      <button class="tile" data-leave><div>位置</div><h3>我在家</h3><p>离开住所</p></button>
    </div>
    <div class="section">活动记录</div>
    ${D.HOME_LOG.map((h) => `<div class="cell"><h3>${esc(h.t)}</h3><p>${esc(h.text)}</p></div>`).join("")}`);
  }

  function camView() {
    const S = E.S;
    const fig = S.door.present ? "on" : "";
    return `<div class="app"><div class="nav"><button class="back" data-back>‹ 主屏</button><h1>门镜</h1><button class="act" data-ir>红外</button></div>
      <div class="cam ${S.door.ir ? "ir" : ""} ${S.signal===0 ? "static" : ""}">
        <div class="hall"><div class="door"><div class="peep"></div></div><div class="figure ${fig}"></div></div>
        <div class="cam-hud"><span>CAM-302 ${E.clock().hms}</span><span>${S.door.present ? "移动" : "静止"}</span></div>
        <div class="cam-sub">${esc(S.door.line || (S.door.present ? "楼道里有人。" : "楼道空着。"))}</div>
      </div>
      <div class="kb">
        <button data-camhist>历史 00:22</button>
        <button data-talk="你是谁">问：你是谁</button>
        <button data-talk="我看见照片了">说：我看见照片了</button>
        <button data-talk="予宁在哪">问：予宁在哪</button>
        <button data-opendoor>开门</button>
      </div>
      <div class="composer"><input id="talk" placeholder="对着门镜说话"><button data-talkgo>送出</button></div>
    </div>`;
  }

  function recsView() {
    const S = E.S;
    const extra = S.recsExtra || [];
    const all = D.RECS.concat(extra);
    return appShell("录音", all.map((r) => `<div class="cell" data-rec="${r.id}"><h3>${esc(r.title)}</h3><p>${esc(r.t)} · ${esc(r.dur)} · ${esc(r.tag)}</p>${S.recPlay===r.id ? `<div class="wave">${Array.from({length:24}).map((_,i)=>`<i style="height:${8+(i*7)%28}px"></i>`).join("")}</div><p>${esc(r.text)}</p><div class="kb"><button data-cmp="${r.id}">加入比对</button></div>` : ""}</div>`).join("") + compareBar());
  }

  function vmView() {
    const S = E.S;
    return appShell("留言", D.VOICEMAILS.map((v) => {
      const p = person(v.who);
      return `<div class="cell" data-vm="${v.id}"><h3>${esc(p.name)}</h3><p>${esc(v.t)} · ${esc(v.dur)}</p>${S.voicemailHeard[v.id] ? `<p>${esc(v.text)}</p><div class="kb"><button data-cmp="${v.id}">加入比对</button></div>` : `<p class="muted">点按播放</p>`}</div>`;
    }).join("") + compareBar());
  }

  function compareBar() {
    const S = E.S;
    if (!S.compare.a && !S.compare.b) return `<div class="pad muted small">可将两段录音加入比对。</div>`;
    return `<div class="pad">比对：${esc(S.compare.a || "—")} / ${esc(S.compare.b || "—")} ${S.compare.a && S.compare.b ? `<button data-cmpgo>开始比对</button>` : ""}</div>`;
  }

  function filesView() {
    const S = E.S;
    if (S.sub === "echo") {
      return appShell("YX-07", D.ECHO_LOG.map((l) => `<div class="cell"><p>${esc(l)}</p></div>`).join("") + `<div class="pad"><button class="tile" data-term style="width:100%">终止记录</button></div>
        <div class="composer"><input id="conf" placeholder="写下自述"><button data-conf>送出</button></div>`);
    }
    const list = D.FILES.filter((f) => !f.hidden || S.filesPin);
    return appShell("文件", list.map((f) => `<div class="row" data-file="${f.id}"><div class="grow"><div>${esc(f.name)}</div><div class="muted small">${esc(f.meta)}</div></div></div>`).join("") + (!S.filesPin ? `<div class="row" data-hiddenfiles><div class="grow">隐藏项目</div><div class="muted">🔒</div></div>` : `<div class="section">声纹比对</div><div class="cell"><p>vm1 / vm4 底噪峰值相同。vm3 与河边录音同一空间混响。12月18日「别找我」不是现场声。</p></div>`));
  }

  function echoView() {
    E.S.echoOpen = true;
    E.ev("echo");
    return filesViewEcho();
  }
  function filesViewEcho() {
    E.S.sub = "echo";
    return filesView();
  }

  function settingsView() {
    const S = E.S;
    if (S.sub === "saves") {
      const all = E.loadAll();
      return appShell("存档", [1, 2, 3].map((n) => `<div class="cell"><h3>档位 ${n}</h3><p>${all[n] ? new Date(all[n].at).toLocaleString() : "空"}</p><div class="kb"><button data-save="${n}">存档</button><button data-load="${n}">读档</button></div></div>`).join(""));
    }
    if (S.sub === "screen") {
      return appShell("屏幕使用时间", D.SCREEN_TIME.map((x) => `<div class="cell"><h3>${esc(x.app)}</h3><p>${esc(x.t)} · ${esc(x.dur)}</p></div>`).join(""));
    }
    return appShell("设置", `
      <div class="group">
        <div class="row"><div class="grow">沈予安</div><div class="muted">13800006023</div></div>
        <div class="row" data-set="screen"><div class="grow">屏幕使用时间</div><div class="chev">›</div></div>
        <div class="row"><div class="grow">电量</div><div class="muted">${S.battery}%</div></div>
      </div>
      <div class="group">
        <div class="row" data-set="saves"><div class="grow">存档与读档</div><div class="chev">›</div></div>
        <div class="row" data-restart><div class="grow danger">重新开始</div></div>
      </div>
      <div class="group">
        <div class="row" data-give><div class="grow">把手机交给门外</div></div>
        <div class="row" data-wipe><div class="grow danger">彻底删除最近删除</div></div>
      </div>
    `);
  }

  function findView() {
    E.inspectFind();
    return appShell("查找", `<div class="cell"><h3>沈予宁的 iPhone</h3><p>离线 · 最后定位 临川河 青石埠 · 12月12日 22:04</p></div>
      <div class="cell"><h3>本机</h3><p>梧桐里 17号 302 · 现在</p></div>
      <div class="cell"><h3>未知设备</h3><p>同一号码 · 信号漂移 · 楼道</p></div>`);
  }

  function walletView() {
    E.inspectWallet();
    return appShell("钱包", D.WALLET.map((w) => `<div class="cell"><h3>${esc(w.name)} <span class="muted">${esc(w.amt)}</span></h3><p>${esc(w.t)} · ${esc(w.note)}</p></div>`).join(""));
  }

  function renderApp() {
    const S = E.S;
    const id = S.app;
    if (id === "sms") return smsThread ? threadView("sms", smsThread) : appShell("信息", listThreads("sms"));
    if (id === "chat") return chatThread ? threadView("chat", chatThread) : appShell("渡", listThreads("chat"));
    if (id === "phone") return phoneView();
    if (id === "contacts") return contactsView();
    if (id === "photos") return photosView();
    if (id === "notes") return notesView();
    if (id === "browser") return browserView();
    if (id === "map") return mapView();
    if (id === "news") return newsView();
    if (id === "social") return socialView();
    if (id === "cal") return calView();
    if (id === "clock") return clockView();
    if (id === "homek") return homekView();
    if (id === "cam") return camView();
    if (id === "recs") return recsView();
    if (id === "vm") return vmView();
    if (id === "files") return filesView();
    if (id === "echo") return echoView();
    if (id === "settings") return settingsView();
    if (id === "find") return findView();
    if (id === "wallet") return walletView();
    return appShell("应用", "<div class='pad'>空白</div>");
  }

  function render() {
    const S = E.S;
    renderStatus();
    renderCall();
    renderEnding();
    if (S.ending) return;
    if (pinMode === "pad" || pinMode === "album" || pinMode === "files") {
      view.innerHTML = pinView();
    } else if (!S.unlocked) {
      view.innerHTML = lockView();
    } else if (S.screen === "home" || !S.app) {
      view.innerHTML = homeView();
    } else {
      view.innerHTML = renderApp();
      const msgs = $("msgs");
      if (msgs) msgs.scrollTop = msgs.scrollHeight;
    }
    bind();
  }

  function bind() {
    const S = E.S;
    view.querySelectorAll("[data-app]").forEach((el) => el.onclick = () => {
      g.PhoneAudio.ensure();
      E.openApp(el.getAttribute("data-app"));
    });
    view.querySelectorAll("[data-pg]").forEach((el) => el.onclick = (e) => { e.stopPropagation(); homePage = +el.getAttribute("data-pg"); render(); });
    const homeEl = view.querySelector(".home");
    if (homeEl) {
      let sx = 0;
      homeEl.addEventListener("touchstart", (e) => { sx = e.changedTouches[0].clientX; }, { passive: true });
      homeEl.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].clientX - sx;
        if (dx < -40) homePage = 1;
        if (dx > 40) homePage = 0;
        if (Math.abs(dx) > 40) render();
      }, { passive: true });
    }
    const back = view.querySelector("[data-back]");
    if (back) back.onclick = () => {
      if (S.sub) { S.sub = null; render(); return; }
      if (noteId) { noteId = null; render(); return; }
      if (contactId) { contactId = null; render(); return; }
      E.goHome();
    };
    const lock = view.querySelector(".lock");
    if (lock) {
      lock.onclick = (e) => {
        if (e.target.closest("[data-flash]") || e.target.closest("[data-cam]")) return;
        g.PhoneAudio.ensure();
        S.faceTried = true;
        pinMode = "pad";
        pinBuf = "";
        render();
      };
    }
    const flash = view.querySelector("[data-flash]");
    if (flash) flash.onclick = (e) => { e.stopPropagation(); document.body.style.filter = "brightness(1.4)"; setTimeout(() => document.body.style.filter = "", 400); };
    const cam = view.querySelector("[data-cam]");
    if (cam) cam.onclick = (e) => {
      e.stopPropagation();
      S.faceTried = true; pinMode = "pad"; render();
    };
    view.querySelectorAll("[data-k]").forEach((el) => el.onclick = () => {
      const k = el.getAttribute("data-k");
      if (k === "cancel") { pinMode = E.S.unlocked ? "unlock" : "lock"; pinBuf = ""; render(); return; }
      if (k === "del") { pinBuf = pinBuf.slice(0, -1); render(); return; }
      pinBuf += k;
      if (pinBuf.length >= 4) {
        if (pinMode === "unlock" || pinMode === "pad") {
          if (E.unlockTry(pinBuf)) { pinMode = "unlock"; pinBuf = ""; }
          else pinBuf = "";
        } else if (pinMode === "album") {
          if (pinBuf === D.ALBUM_PIN) { S.albumUnlocked = true; S.album = "最近删除"; S.deletedAlbum = true; pinMode = "unlock"; }
          else { g.PhoneAudio.fail(); }
          pinBuf = "";
        } else if (pinMode === "files") {
          if (pinBuf === D.HIDDEN_PIN) { S.filesPin = true; S.hiddenOpen = true; S.echoOpen = true; pinMode = "unlock"; E.ev("echo"); }
          else g.PhoneAudio.fail();
          pinBuf = "";
        }
      }
      render();
    });
    view.querySelectorAll("[data-thread]").forEach((el) => el.onclick = () => {
      const [kind, id] = el.getAttribute("data-thread").split(":");
      if (kind === "sms") smsThread = id; else chatThread = id;
      render();
    });
    const bt = view.querySelector("[data-backthread]");
    if (bt) bt.onclick = () => { smsThread = null; chatThread = null; render(); };
    const send = view.querySelector("[data-send]");
    if (send) send.onclick = () => {
      const inp = $("inp");
      if (smsThread) E.sendSms(smsThread, inp.value);
      if (chatThread) E.sendChat(chatThread, inp.value);
      inp.value = "";
    };
    view.querySelectorAll("[data-hint]").forEach((el) => el.onclick = () => {
      const inp = $("inp"); if (inp) inp.value = el.getAttribute("data-hint");
    });
    view.querySelectorAll("[data-album]").forEach((el) => el.onclick = () => {
      const a = el.getAttribute("data-album");
      if (a === "最近删除" && !S.albumUnlocked && !S.deletedAlbum) {
        S.album = "最近删除"; S.deletedAlbum = true; render(); return;
      }
      S.album = a; render();
    });
    view.querySelectorAll("[data-photo]").forEach((el) => el.onclick = () => {
      const id = el.getAttribute("data-photo");
      S.photo = id; E.markPhoto(id); render();
    });
    const cp = view.querySelector("[data-closephoto]");
    if (cp) cp.onclick = () => { S.photo = null; render(); };
    view.querySelectorAll("[data-note]").forEach((el) => el.onclick = () => { noteId = el.getAttribute("data-note"); render(); });
    const sn = view.querySelector("[data-savenote]");
    if (sn) sn.onclick = () => {
      S.playerNotes = $("noteedit").value;
      S.notes.unshift({ id: "np" + Date.now(), title: "今晚", time: E.clock().hm, body: S.playerNotes });
      noteId = null; render();
    };
    view.querySelectorAll("[data-call]").forEach((el) => el.onclick = (e) => {
      e.stopPropagation();
      E.callPerson(el.getAttribute("data-call"));
    });
    view.querySelectorAll("[data-callrow]").forEach((el) => el.onclick = () => {
      E.inspectCall(el.getAttribute("data-callrow"));
    });
    view.querySelectorAll("[data-phonesub]").forEach((el) => el.onclick = () => {
      const s = el.getAttribute("data-phonesub");
      S.sub = s === "recents" ? null : s; pinBuf = ""; render();
    });
    view.querySelectorAll("[data-dial]").forEach((el) => el.onclick = () => { pinBuf += el.getAttribute("data-dial"); render(); });
    const dc = view.querySelector("[data-dialcall]");
    if (dc) dc.onclick = () => {
      const n = pinBuf.replace(/\D/g, "");
      const found = Object.values(D.PEOPLE).find((p) => p.phone === n);
      if (n === "15000002216") { E.addJiangContact(); E.callPerson("jiang"); }
      else if (n === "18600004200") E.callPerson("pei");
      else if (found) E.callPerson(found.id);
      else E.toast("无法接通");
      pinBuf = "";
    };
    view.querySelectorAll("[data-contact]").forEach((el) => el.onclick = () => { contactId = el.getAttribute("data-contact"); render(); });
    view.querySelectorAll("[data-sms]").forEach((el) => el.onclick = () => { E.openApp("sms"); smsThread = el.getAttribute("data-sms"); render(); });
    view.querySelectorAll("[data-chat]").forEach((el) => el.onclick = () => { E.openApp("chat"); chatThread = el.getAttribute("data-chat"); render(); });
    view.querySelectorAll("[data-url]").forEach((el) => el.onclick = () => {
      const url = el.getAttribute("data-url");
      E.openApp("browser");
      E.openBrowser(url);
      render();
    });
    const bs = view.querySelector("[data-bsearch]");
    if (bs) bs.onclick = () => { E.searchBrowser($("bq").value); render(); };
    const bh = view.querySelector("[data-bhome]");
    if (bh) bh.onclick = () => { S.browser.page = null; render(); };
    view.querySelectorAll("[data-map]").forEach((el) => el.onclick = () => { E.inspectMap(el.getAttribute("data-map")); render(); });
    view.querySelectorAll("[data-hk]").forEach((el) => el.onclick = () => {
      const k = el.getAttribute("data-hk");
      if (k === "lock") {
        if (S.home.lock) E.remoteUnlock();
        else { S.home.lock = true; S.door.locked = true; E.toast("已锁定"); }
      } else S.home[k] = !S.home[k];
      if (k === "hall") S.door.ir = !S.home.hall;
      render();
    });
    const leave = view.querySelector("[data-leave]");
    if (leave) leave.onclick = () => E.leaveHome();
    const ir = view.querySelector("[data-ir]");
    if (ir) ir.onclick = () => { S.door.ir = !S.door.ir; render(); };
    const ch = view.querySelector("[data-camhist]");
    if (ch) ch.onclick = () => {
      S.door.line = "历史 00:22：楼道里站着一个穿你外套的人。截屏已在相册。";
      E.ev("hallPhoto");
      render();
    };
    view.querySelectorAll("[data-talk]").forEach((el) => el.onclick = () => E.talkDoor(el.getAttribute("data-talk")));
    const tg = view.querySelector("[data-talkgo]");
    if (tg) tg.onclick = () => E.talkDoor($("talk").value);
    const od = view.querySelector("[data-opendoor]");
    if (od) od.onclick = () => E.openDoor();
    view.querySelectorAll("[data-rec]").forEach((el) => el.onclick = () => {
      const id = el.getAttribute("data-rec");
      S.recPlay = id; E.hearRec(id); render();
    });
    view.querySelectorAll("[data-vm]").forEach((el) => el.onclick = () => {
      const id = el.getAttribute("data-vm");
      E.hearVm(id); render();
    });
    view.querySelectorAll("[data-cmp]").forEach((el) => el.onclick = (e) => {
      e.stopPropagation();
      const id = el.getAttribute("data-cmp");
      if (!S.compare.a) S.compare.a = id; else S.compare.b = id;
      render();
    });
    const cg = view.querySelector("[data-cmpgo]");
    if (cg) cg.onclick = () => E.compareVoice(S.compare.a, S.compare.b);
    view.querySelectorAll("[data-file]").forEach((el) => el.onclick = () => {
      const id = el.getAttribute("data-file");
      if (id === "f2") E.ev("debt");
      if (id === "f5") { S.sub = "echo"; S.echoOpen = true; E.ev("echo"); }
      if (id === "f6") E.ev("compare");
      render();
    });
    const hf = view.querySelector("[data-hiddenfiles]");
    if (hf) hf.onclick = () => { pinMode = "files"; pinBuf = ""; S.unlocked = true; view.innerHTML = pinView(); bind(); };
    const term = view.querySelector("[data-term]");
    if (term) term.onclick = () => E.terminateEcho();
    const conf = view.querySelector("[data-conf]");
    if (conf) conf.onclick = () => E.confess($("conf").value);
    view.querySelectorAll("[data-set]").forEach((el) => el.onclick = () => { S.sub = el.getAttribute("data-set"); render(); });
    view.querySelectorAll("[data-save]").forEach((el) => el.onclick = () => E.saveSlot(el.getAttribute("data-save")));
    view.querySelectorAll("[data-load]").forEach((el) => el.onclick = () => { E.loadSlot(el.getAttribute("data-load")); render(); });
    const rs = view.querySelector("[data-restart]");
    if (rs) rs.onclick = () => { if (confirm("重新开始？当前进度会丢失。")) { E.restart(); pinBuf = ""; smsThread = chatThread = noteId = contactId = null; render(); } };
    const gv = view.querySelector("[data-give]");
    if (gv) gv.onclick = () => E.givePhone();
    const wp = view.querySelector("[data-wipe]");
    if (wp) wp.onclick = () => E.destroyEvidence();
  }

  $("homebar").onclick = () => {
    const S = E.S;
    if (!S.unlocked) {
      g.PhoneAudio.ensure();
      S.faceTried = true;
      pinMode = "pad";
      pinBuf = "";
      render();
      return;
    }
    smsThread = chatThread = noteId = contactId = null;
    pinMode = "unlock";
    $("toast").classList.remove("show");
    E.goHome();
  };

  E.on((kind, payload) => {
    if (kind === "banner") renderBanner();
    if (kind === "toast") {
      const t = $("toast");
      t.textContent = payload; t.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
    }
    if (kind === "shake") { screen.classList.remove("shake"); void screen.offsetWidth; screen.classList.add("shake"); }
    if (kind === "glitch") { screen.classList.remove("glitch"); void screen.offsetWidth; screen.classList.add("glitch"); }
    if (kind === "clock") {
      renderStatus();
      const lockT = view.querySelector(".lock-time .t");
      if (lockT) lockT.textContent = E.clock().hm;
    }
    if (kind === "call" || kind === "ending" || kind === "loop" || kind === "tick") render();
  });

  document.addEventListener("click", () => g.PhoneAudio.ensure(), { once: true });
  E.boot();
  render();
})(window);
