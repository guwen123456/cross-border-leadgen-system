(function (g) {
  const D = g.GAME_DATA;
  const SAVE_KEY = "midnight0023_saves";
  const AUTO_KEY = "midnight0023_auto";

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function pad(n) { return String(n).padStart(2, "0"); }

  function fresh() {
    return {
      loop: 1,
      t: 0,
      unlocked: false,
      pinFails: 0,
      faceTried: false,
      battery: D.START_BAT,
      signal: 2,
      screen: "lock",
      app: null,
      sub: null,
      page: 0,
      flags: {},
      evidence: {},
      sms: clone(D.SMS_SEED),
      chat: clone(D.CHAT_SEED),
      notes: clone(D.NOTES),
      deletedNotes: clone(D.NOTES_DELETED),
      photos: clone(D.PHOTOS),
      unread: { sms: 1, chat: 1, cam: 1, phone: 1 },
      typing: {},
      recalled: {},
      door: { present: false, light: true, locked: true, ir: false, line: "", historyOpen: false },
      home: { hall: true, living: true, dryer: false, lock: true },
      alarmOn: true,
      call: null,
      incoming: null,
      ending: null,
      banners: [],
      fired: {},
      choices: [],
      playerNotes: "",
      browser: { q: "", page: null },
      mapDay: "今天",
      album: "全部",
      photo: null,
      recPlay: null,
      recsExtra: [],
      hiddenOpen: false,
      echoOpen: false,
      compare: { a: null, b: null },
      camTalk: "",
      lastSave: 0,
      idleHint: 0,
      glitch: 0,
      newsLive: false,
      socialLive: clone(D.SOCIAL),
      voicemailHeard: {},
      recHeard: {},
      walletSeen: false,
      findSeen: false,
      calSeen: false,
      deletedAlbum: false,
      albumUnlocked: false,
      filesPin: false,
      confession: "",
      outsideMood: 0,
      policeEta: null,
      luhengEta: null,
      guwanEta: null,
      gushenEta: null,
      leftHome: false,
      phoneGiven: false,
      destroyed: false,
      terminated: false,
      openedDoor: false,
      loopNotice: false
    };
  }

  let S = fresh();
  let timer = null;
  let lastReal = 0;
  const listeners = [];

  function on(fn) { listeners.push(fn); }
  function emit(kind, payload) { listeners.forEach((fn) => fn(kind, payload, S)); }

  function clock(t) {
    const total = 23 * 60 + (t == null ? S.t : t);
    const h = Math.floor(total / 3600) % 24;
    const m = Math.floor((total % 3600) / 60);
    const s = Math.floor(total % 60);
    return { h, m, s, hm: pad(h) + ":" + pad(m), hms: pad(h) + ":" + pad(m) + ":" + pad(s) };
  }

  function flag(k, v) { S.flags[k] = v == null ? true : v; }
  function has(k) { return !!S.flags[k]; }
  function ev(k) { S.evidence[k] = true; }
  function saw(k) { return !!S.evidence[k]; }

  function addSms(thread, msg) {
    if (!S.sms[thread]) S.sms[thread] = [];
    S.sms[thread].push(msg);
    if (msg.from === "them") S.unread.sms = (S.unread.sms || 0) + 1;
  }
  function addChat(thread, msg) {
    if (!S.chat[thread]) S.chat[thread] = [];
    S.chat[thread].push(msg);
    if (msg.from === "them") S.unread.chat = (S.unread.chat || 0) + 1;
  }

  function banner(app, title, body, ico) {
    S.banners.push({ app, title, body, ico: ico || "●", id: Date.now() + Math.random() });
    emit("banner");
    emit("tick");
    g.PhoneAudio.sms();
    g.PhoneAudio.vibrate([30, 40, 30]);
  }

  function toast(text) { emit("toast", text); }

  function fireOnce(id, fn) {
    if (S.fired[id]) return;
    S.fired[id] = true;
    fn();
  }

  function knock(n) {
    if (n === 3) g.PhoneAudio.knock3();
    else g.PhoneAudio.knock();
    g.PhoneAudio.vibrate([80, 40, 80]);
    emit("shake");
    S.door.present = true;
    S.unread.cam = 1;
    emit("tick");
  }

  function outsideSay(line, speak) {
    S.door.line = line;
    S.door.present = true;
    if (speak) g.PhoneAudio.speak(line);
    banner("门镜", "门口", line, "◉");
  }

  function scheduleReply(kind, thread, delay, text, extra) {
    const at = S.t + delay;
    const id = "r_" + kind + "_" + thread + "_" + at + "_" + Math.random().toString(16).slice(2);
    S.typing[thread] = kind;
    emit("tick");
    const check = () => {
      if (S.ending) return;
      if (S.t >= at) {
        delete S.typing[thread];
        const msg = Object.assign({ id, from: "them", t: clock().hm, text }, extra || {});
        if (kind === "sms") addSms(thread, msg);
        else addChat(thread, msg);
        banner(kind === "sms" ? "信息" : "渡", D.PEOPLE[thread] ? D.PEOPLE[thread].name : thread, text, "✉");
        emit("tick");
      } else {
        setTimeout(check, 200);
      }
    };
    setTimeout(check, 200);
  }

  function evidenceScore() {
    const keys = ["hallPhoto", "riverPhoto", "wetPhoto", "receipt", "map12", "dryer", "noteLie", "noteDeleted", "realVm", "fakeVm", "compare", "zhou", "jiang", "chenAlibi", "echo", "calendar", "wallet", "scarf", "proto", "debt"];
    return keys.filter((k) => saw(k)).length;
  }

  function canTrueEnd() {
    return saw("hallPhoto") && saw("riverPhoto") && saw("noteDeleted") && saw("realVm") && saw("compare") && saw("echo") && saw("map12") && !S.openedDoor && !S.phoneGiven && !S.destroyed;
  }

  function endGame(id, title, body) {
    if (S.ending) return;
    S.ending = { id, title, body };
    S.call = null;
    S.incoming = null;
    emit("ending");
    autoSave();
  }

  function doLoop() {
    const keep = {
      loop: S.loop + 1,
      evidence: clone(S.evidence),
      flags: clone(S.flags),
      notes: clone(S.notes),
      deletedNotes: clone(S.deletedNotes),
      photos: clone(S.photos),
      playerNotes: S.playerNotes,
      choices: clone(S.choices),
      albumUnlocked: S.albumUnlocked,
      filesPin: S.filesPin,
      hiddenOpen: S.hiddenOpen,
      echoOpen: S.echoOpen,
      voicemailHeard: clone(S.voicemailHeard),
      recHeard: clone(S.recHeard),
      confession: S.confession
    };
    const bat = Math.max(4, S.battery - 3);
    S = fresh();
    Object.assign(S, keep);
    S.battery = bat;
    S.unlocked = false;
    S.screen = "lock";
    S.loopNotice = true;
    S.sms.self.push({ id: "loop" + S.loop, from: "them", t: "00:23", text: "一会儿有人敲门，无论他说什么，千万不要开门。" });
    if (S.loop >= 2) {
      S.notes.unshift({ id: "nloop" + S.loop, title: "不要开", time: "今天 00:23", body: "电量比刚才少。相册里那张截屏还在。", locked: false });
    }
    g.PhoneAudio.glitch();
    emit("glitch");
    emit("loop");
    banner("信息", "沈予安", "一会儿有人敲门，无论他说什么，千万不要开门。", "✉");
    autoSave();
  }

  function tickEvents() {
    const t = S.t;
    const c = clock();

    if (t >= 1) fireOnce("sms0", () => {
      banner("信息", "沈予安", "一会儿有人敲门，无论他说什么，千万不要开门。", "✉");
    });

    if (t >= 4) fireOnce("knock1", () => {
      knock(1);
      banner("门镜", "门口有人", "移动侦测", "◉");
    });

    if (t >= 7) fireOnce("voice1", () => {
      const line = S.loop === 1
        ? "我知道他让你不要开门。现在打开相册，看看最近删除里的那张照片。"
        : "又是这一分钟。你已经听过一遍了。打开最近删除。";
      outsideSay(line, true);
    });

    if (t >= 18) fireOnce("knock2", () => knock(1));

    if (t >= 40) fireOnce("out2", () => {
      addSms("self", { id: "s_out2", from: "them", t: clock().hm, text: "照片看了吗。那是00:22的楼道。你在屋里，拍的人是谁。" });
      banner("信息", "沈予安", "照片看了吗。那是00:22的楼道。", "✉");
    });

    if (t >= 70) fireOnce("wan_t", () => {
      S.typing.guwan = "sms";
      emit("tick");
    });
    if (t >= 78) fireOnce("wan_m", () => {
      delete S.typing.guwan;
      addSms("guwan", { id: "g_live", from: "them", t: clock().hm, text: "你还没睡？开门之前先给我打电话。" });
      banner("信息", "顾晚", "你还没睡？开门之前先给我打电话。", "✉");
    });

    if (t >= 110) fireOnce("bat1", () => { S.battery = Math.max(1, S.battery - 1); });

    if (t >= 140) fireOnce("sig", () => {
      S.signal = 0;
      g.PhoneAudio.glitch();
      emit("glitch");
      toast("无服务");
    });
    if (t >= 155) fireOnce("sig2", () => { S.signal = 1; });

    if (t >= 180) fireOnce("heng", () => {
      addChat("luheng", { id: "cl_live", from: "them", t: clock().hm, text: "你那边怎么那么吵。我听见楼道里有人说话。" });
      banner("渡", "陆衡", "你那边怎么那么吵。", "✉");
    });

    if (t >= 220) fireOnce("knock3", () => knock(3));

    if (t >= 250) fireOnce("tang", () => {
      addChat("sutang", { id: "cs_live", from: "them", t: clock().hm, text: "予安哥，宁宁的号刚刚又亮了一下。定位失败。你看见了吗？" });
      banner("渡", "苏棠", "宁宁的号刚刚又亮了一下。", "✉");
    });

    if (t >= 290) fireOnce("out3", () => {
      outsideSay(S.loop >= 2 ? "陆衡如果上来，别让他看见我。他看不见循环。" : "有人要上来。先别开门。", true);
    });

    if (t >= 330) fireOnce("wan_call", () => {
      if (!has("wanToldDoor")) incoming("guwan");
    });

    if (t >= 380) fireOnce("zhou", () => {
      addSms("zhou", { id: "z_live", from: "them", t: clock().hm, text: "302，楼道吵。我门镜里有个人，穿着跟你一样。" });
      banner("信息", "周眠", "我门镜里有个人，穿着跟你一样。", "✉");
    });

    if (t >= 430) fireOnce("news", () => {
      S.newsLive = true;
      banner("新闻", "临川夜报", "城东夜间信号不稳 运营商称正在排查", "◉");
    });

    if (t >= 480) fireOnce("gushen", () => {
      addSms("gushen", { id: "d_live", from: "them", t: clock().hm, text: "样机在你那儿吧。别关机。我过来拿。" });
      banner("信息", "顾深", "样机在你那儿吧。别关机。", "✉");
      S.gushenEta = S.t + 90;
    });

    if (t >= 540) fireOnce("mom", () => {
      addSms("mother", { id: "m_live", from: "them", t: clock().hm, text: "安安，妈睡不着。你要是看见宁宁，先带她回家。" });
      banner("信息", "妈", "你要是看见宁宁，先带她回家。", "✉");
    });

    if (t >= 600) fireOnce("out4", () => {
      if (S.loop >= 3 && saw("noteDeleted")) outsideSay("你记起来了就说出来。对着门说。别让我进去。", true);
      else outsideSay("我快没时间了。01:10 以前做决定。", true);
    });

    if (t >= 700) fireOnce("bat2", () => { S.battery = Math.max(1, S.battery - 1); });

    if (t >= 760) fireOnce("recall", () => {
      const th = S.chat.guwan;
      const m = th.find((x) => x.id === "cg7");
      if (m && !has("keepCg7")) {
        m.recalled = true;
        m.text = "顾晚撤回了一条消息";
        toast("顾晚撤回了一条消息");
      }
    });

    if (t >= 820) fireOnce("pei", () => {
      addSms("pei", { id: "pei1", from: "them", t: clock().hm, text: "YX-07 不该离开实验室。把它放回桌面，不要终止记录。" });
      banner("信息", "裴照", "YX-07 不该离开实验室。", "✉");
    });

    if (t >= 900) fireOnce("out5", () => {
      outsideSay(has("heardRiver") ? "你听见河边那段了。那是你的声音。" : "最近删除里不止一张照片。", false);
    });

    if (t >= 980) fireOnce("jiang_hint", () => {
      if (!saw("jiang")) {
        S.socialLive.unshift({ id: "so_live", who: "jiang", t: clock().hm, text: "有人半夜又来问12号晚上买烟的事。我还是那句话：男生，湿眼睛，九点四十。", img: null });
      }
    });

    if (S.policeEta && t >= S.policeEta) fireOnce("police_arr", () => {
      S.policeEta = null;
      if (S.openedDoor) return;
      knock(2);
      incoming("chen");
      outsideSay("警察来了我会下楼。你自己选要不要说实话。", false);
      setTimeout(() => {
        if (S.ending) return;
        if (has("blameShen") && saw("compare")) {
          endGame("frame", "替罪", "陈屿带走了顾深。合成的声音成了呈堂的东西。\n\n寻人启事还贴在楼道里。东闸的清淤没有提前。\n\n你把门锁好。00:23 没有再响。你却再也睡不着。");
        } else if (evidenceScore() < 4 && !has("confessed")) {
          endGame("case", "立案", "陈屿在客厅坐下。他问你 12 号晚上在哪。\n\n你说你在家。他看着你烘干的外套，没有拆穿，只是把笔录翻到空白页。\n\n沈予宁仍是失踪人口。");
        } else if (evidenceScore() >= 6 && !canTrueEnd()) {
          endGame("record", "笔录", "你把能找到的东西都放在桌上。陈屿听完，没有立刻上手铐。\n\n他说东闸下周清淤。他让你别离开临川。\n\n门外的楼道空了。你不知道 01:10 还会不会来。");
        }
      }, 8000);
    });

    if (S.luhengEta && t >= S.luhengEta) fireOnce("heng_arr", () => {
      S.luhengEta = null;
      knock(2);
      banner("门镜", "陆衡", "予安，开门。我在门口。", "◉");
      S.door.line = "陆衡站在门外。楼道里刚才那个人不见了。";
      S.door.present = true;
      flag("hengHere");
    });

    if (S.guwanEta && t >= S.guwanEta) fireOnce("wan_arr", () => {
      S.guwanEta = null;
      knock(2);
      incoming("guwan");
      S.door.line = "顾晚在门口。她挡住了猫眼。";
      flag("wanHere");
    });

    if (S.gushenEta && t >= S.gushenEta) fireOnce("shen_arr", () => {
      S.gushenEta = null;
      addSms("gushen", { id: "d_arr", from: "them", t: clock().hm, text: "我在楼下。储物间的钥匙我还有一把。你把样机放门口就行，别见面。" });
      banner("信息", "顾深", "我在楼下。", "✉");
    });

    if (S.alarmOn && c.hm === "00:23" && t > 10) fireOnce("alarm_weird", () => {});

    if (t >= D.LOOP_END) fireOnce("loopend", () => {
      if (S.terminated && canTrueEnd() && has("confessed")) {
        endGame("qingshi", "青石埠", "天亮以后，东闸的清淤提前结束。\n\n陈屿在闸口找到了沈予宁。\n\n你把余响放回桌面，拨了那个你存了十一天的号码。\n\n这一次，00:23 没有再来。");
      } else if (S.terminated && !canTrueEnd()) {
        endGame("format", "空白切片", "记录停了。房间忽然变得很亮。\n\n你记得河边的风，记得有人在后退，记得自己伸手。\n\n然后这些记忆又碎开。你走到楼下，没有再回来。");
      } else {
        doLoop();
      }
    });

    if (S.battery <= 0) fireOnce("dead", () => {
      endGame("dead", "电量耗尽", "屏幕黑了。敲门声还在。\n\n你没有再看见 00:23。");
    });
  }

  function incoming(who) {
    S.incoming = who;
    g.PhoneAudio.ring();
    g.PhoneAudio.vibrate([200, 100, 200, 100, 200]);
    emit("call");
  }

  function answer() {
    if (!S.incoming) return;
    S.call = S.incoming;
    S.incoming = null;
    emit("call");
  }
  function hang() {
    S.incoming = null;
    S.call = null;
    g.PhoneAudio.hang();
    emit("call");
  }

  function unlockTry(pin) {
    if (pin === D.PIN) {
      S.unlocked = true;
      S.screen = "home";
      S.pinFails = 0;
      g.PhoneAudio.unlock();
      emit("tick");
      autoSave();
      return true;
    }
    S.pinFails++;
    g.PhoneAudio.fail();
    emit("shake");
    return false;
  }

  function openApp(id) {
    S.app = id;
    S.sub = null;
    S.screen = "app";
    if (id === "sms") S.unread.sms = 0;
    if (id === "chat") S.unread.chat = 0;
    if (id === "cam") S.unread.cam = 0;
    if (id === "phone") S.unread.phone = 0;
    emit("tick");
  }

  function goHome() {
    S.screen = S.unlocked ? "home" : "lock";
    S.app = null;
    S.sub = null;
    S.photo = null;
    emit("tick");
  }

  function markPhoto(id) {
    const p = S.photos.find((x) => x.id === id);
    if (!p) return;
    if (id === "p_door") ev("hallPhoto");
    if (id === "p_river") ev("riverPhoto");
    if (id === "p_wet") ev("wetPhoto");
    if (id === "p_receipt") { ev("receipt"); ev("wallet"); }
    if (id === "p_proto") ev("proto");
    if (id === "p_scarf") ev("scarf");
    if (id === "p_store") ev("store");
  }

  function sendSms(thread, text) {
    text = (text || "").trim();
    if (!text) return;
    addSms(thread, { id: "me" + Date.now(), from: "me", t: clock().hm, text });
    S.choices.push({ t: S.t, k: "sms", thread, text });
    reactSms(thread, text);
    emit("tick");
    autoSave();
  }

  function sendChat(thread, text) {
    text = (text || "").trim();
    if (!text) return;
    addChat(thread, { id: "me" + Date.now(), from: "me", t: clock().hm, text });
    S.choices.push({ t: S.t, k: "chat", thread, text });
    reactChat(thread, text);
    emit("tick");
    autoSave();
  }

  function reactSms(thread, text) {
    const x = text.replace(/\s/g, "");
    if (thread === "self") {
      if (/开门|开了/.test(x)) scheduleReply("sms", "self", 4, "不要。你开过一次。那一次没有后来。");
      else if (/照片|相册|删除/.test(x)) scheduleReply("sms", "self", 5, saw("hallPhoto") ? "对。那是我。也是你。00:22 我在门外，你在屋里。" : "先打开最近删除。别只看缩略图。");
      else if (/你是谁|谁/.test(x)) scheduleReply("sms", "self", 5, S.loop >= 2 ? "我是上一轮没能把话说完的你。" : "你先看照片。看完再问。");
      else if (/予宁|宁宁|妹妹/.test(x)) scheduleReply("sms", "self", 6, saw("riverPhoto") ? "她没有失踪。你知道她在哪。" : "先别问她。先问你自己 12 号晚上在哪。");
      else scheduleReply("sms", "self", 6, "少说话。看手机。时间不够。");
    }
    if (thread === "guwan") {
      if (/开门|门外|敲门/.test(x)) {
        flag("wanToldDoor");
        S.guwanEta = S.t + 50;
        scheduleReply("sms", "guwan", 4, "别开。我马上到。谁敲门都别开。");
      } else if (/予宁|宁宁|12/.test(x)) {
        scheduleReply("sms", "guwan", 5, "别想那天。你在家剪片子。我后来上来过。记得吗。");
      } else if (/照片|删除/.test(x)) {
        scheduleReply("sms", "guwan", 5, "最近删除里的东西不要看。看了你会乱。");
      } else scheduleReply("sms", "guwan", 5, "我在。你先深呼吸。");
    }
    if (thread === "luheng") {
      if (/门|敲|外面/.test(x)) {
        S.luhengEta = S.t + 55;
        scheduleReply("sms", "luheng", 4, "我过来。你先别开门，等我到了再说。");
      } else if (/晚|顾晚|撒谎/.test(x)) scheduleReply("sms", "luheng", 5, "她让我给你做不在场证明。我没做。你自己去跟警察讲。");
      else scheduleReply("sms", "luheng", 6, "你还好吗。回我一句。");
    }
    if (thread === "chen") {
      flag("calledChen");
      S.policeEta = S.t + 70;
      if (/予宁|死|河|推/.test(x) && evidenceScore() >= 6) scheduleReply("sms", "chen", 6, "你现在说的和 13 号笔录不一样。我过来。你把门关好。");
      else scheduleReply("sms", "chen", 6, "收到。我十分钟内到梧桐里。在那之前不要破坏现场，也不要离开。");
      if (/顾深|合成|假/.test(x)) flag("blameShen");
    }
    if (thread === "mother") {
      if (/死|河|推|对不起/.test(x)) scheduleReply("sms", "mother", 6, "你在说什么？宁宁昨天还让我别担心。你是不是发烧了。");
      else scheduleReply("sms", "mother", 6, "这么晚还不睡。找到宁宁了吗？");
    }
    if (thread === "sutang") {
      if (/钱|存折|八万/.test(x)) scheduleReply("sms", "sutang", 5, "她说那笔钱在你那儿。她 12 号就是去问这个。");
      else scheduleReply("sms", "sutang", 5, "有消息立刻告诉我。");
    }
    if (thread === "gushen") {
      if (/合成|假|声音/.test(x)) scheduleReply("sms", "gushen", 5, "阿姨需要听见女儿。你没有资格评价我做什么。");
      else if (/样机|余响|手机/.test(x)) scheduleReply("sms", "gushen", 5, "放门口。别让顾晚看见。她会把它毁掉。");
      else scheduleReply("sms", "gushen", 6, "你欠宁宁的，不只是钱。");
    }
    if (thread === "zhou") {
      if (/录音|听见|12/.test(x)) {
        ev("zhou");
        scheduleReply("sms", "zhou", 5, "12 号晚上你回来以后，女的问你身上怎么这么湿。我录了。你要的话我传你。");
        setTimeout(() => {
          if (!S.recsExtra) S.recsExtra = [];
          S.recsExtra.push({ id: "rz", title: "301墙录", t: "12月12日 22:36", dur: "0:24", tag: "周眠", text: "女声：你身上怎么这么湿。男声：下雨。女声：今晚没下雨。" });
          banner("录音", "周眠", "发来一段录音", "◉");
        }, 1200);
      } else scheduleReply("sms", "zhou", 5, "门外那个人还在吗。我不敢开门。");
    }
    if (thread === "han") {
      scheduleReply("sms", "han", 6, "B2-12 登记的是顾深。昨天夜里有人用备用钥匙下去过。监控坏了一段。");
      ev("storeKey");
    }
    if (thread === "jiang") {
      ev("jiang");
      scheduleReply("sms", "jiang", 5, "12号晚上九点四十，你来买烟。门外有个女孩等你。后来你们往河边走。我跟陈警官说过，笔录找不到了。");
    }
    if (thread === "unknown") {
      scheduleReply("sms", "unknown", 5, "（电流声）哥，开门。我冷。");
    }
    if (thread === "pei") {
      if (/终止|解除|关掉/.test(x)) scheduleReply("sms", "pei", 5, "不要终止。样机会把没写完的切片一次性灌回你脑子里。");
      else scheduleReply("sms", "pei", 6, "把 YX-07 放回桌面。顾深没有权限带走它。");
    }
    if (thread === "yuning") {
      scheduleReply("sms", "yuning", 8, "（无法送达）");
    }
  }

  function reactChat(thread, text) {
    const x = text.replace(/\s/g, "");
    if (thread === "guwan") {
      if (/推|河|湿|照片/.test(x)) scheduleReply("chat", "guwan", 5, "你答应过不再提。我帮你是因为我爱你。你现在把这些翻出来，我们两个都完了。");
      else if (/开门|门外/.test(x)) {
        flag("wanToldDoor");
        S.guwanEta = S.t + 48;
        scheduleReply("chat", "guwan", 4, "等我。别让任何人进门。");
      } else scheduleReply("chat", "guwan", 5, "我看着手机。你回我。");
    } else if (thread === "luheng") {
      if (/门|敲/.test(x)) {
        S.luhengEta = S.t + 50;
        scheduleReply("chat", "luheng", 4, "撑住。我下楼。");
      } else scheduleReply("chat", "luheng", 5, "你说话。");
    } else if (thread === "yuning") {
      scheduleReply("chat", "yuning", 7, /钱|还/.test(x) ? "已读" : "对方没有回应");
    } else if (thread === "gushen") {
      scheduleReply("chat", "gushen", 5, /宁/.test(x) ? "你没有资格叫她的名字。" : "样机。");
    } else if (thread === "sutang") {
      scheduleReply("chat", "sutang", 5, "我今晚一直没睡。");
    } else if (thread === "mother") {
      scheduleReply("chat", "mother", 6, "早点睡。");
    } else {
      scheduleReply("chat", thread, 6, "……");
    }
  }

  function callPerson(who) {
    S.call = who;
    emit("call");
    setTimeout(() => {
      if (S.call !== who) return;
      if (who === "yuning") {
        toast("无法接通");
        hang();
        return;
      }
      if (who === "chen") {
        flag("calledChen");
        S.policeEta = S.t + 65;
        toast("陈屿：我过来。你先别开门。");
      }
      if (who === "guwan") {
        flag("wanToldDoor");
        S.guwanEta = S.t + 45;
        toast("顾晚：别开。我马上到。");
      }
      if (who === "luheng") {
        S.luhengEta = S.t + 50;
        toast("陆衡：我过来。");
      }
      if (who === "mother") toast("妈：安安？这么晚……宁宁有消息了？");
      if (who === "gushen") toast("顾深：样机别关机。");
      if (who === "zhou") { ev("zhou"); toast("周眠：我传你那段墙录。"); }
      if (who === "han") { ev("storeKey"); toast("韩朔：B2-12 是顾深租的。"); }
      if (who === "jiang") { ev("jiang"); toast("江晚晴：九点四十，你们往河边走。"); }
      if (who === "self") toast("你听到自己的忙音。另一部手机在楼道里震动。");
      if (who === "unknown") toast("电流声。然后是妹妹的声音：哥，开门。");
      if (who === "pei") toast("裴照：把样机放回桌面。");
      if (who === "sutang") toast("苏棠：有宁宁消息吗？");
    }, 900);
  }

  function openDoor() {
    if (S.home.lock === false || !S.door.locked) {
      S.openedDoor = true;
      if (S.door.present && !has("hengHere") && !has("wanHere")) {
        endGame("open", "门开了", "门外的人抬起头。那张脸和你一样。\n\n两个人同时跨过门槛。\n\n门镜在 00: 后几秒里只录到一片白。");
        return;
      }
    }
    S.home.lock = false;
    S.door.locked = false;
    S.openedDoor = true;
    if (has("hengHere")) {
      endGame("heng", "第三个人", "陆衡进门，看见你，又回头看楼道。\n\n他说：刚才那个人呢？他长得像你。\n\n你没有回答。01:10 还是来了，只是这一次楼道里站着两个活人。");
      return;
    }
    if (has("wanHere")) {
      endGame("wan_door", "她先进来", "顾晚把门反锁。她拿走你的手机，删掉最近删除。\n\n她说：现在谁也证明不了。\n\n门外又响起敲门声。她没有让你过去。");
      return;
    }
    if (S.door.present) {
      endGame("open", "门开了", "门外的人抬起头。那张脸和你一样。\n\n两个人同时跨过门槛。\n\n门镜只录到一片白。");
    } else {
      toast("门外暂时没有人。");
      S.openedDoor = false;
      S.door.locked = true;
      S.home.lock = true;
    }
  }

  function remoteUnlock() {
    S.home.lock = false;
    S.door.locked = false;
    toast("门锁已打开");
    if (S.door.present) setTimeout(openDoor, 600);
  }

  function leaveHome() {
    S.leftHome = true;
    if (S.echoOpen || saw("echo")) {
      endGame("flee", "离开梧桐里", "你走到街上。城市很安静。\n\n口袋里的手机震了一下。\n\n00:23。\n\n一条来自本机号码的短信：一会儿有人敲门。");
    } else {
      endGame("flee2", "夜路", "你没有带上那部多出来的手机。走到埠口的时候，便利店的灯还亮着。\n\n江晚晴抬头看你。她好像认得你。\n\n你的手机没有信号。");
    }
  }

  function givePhone() {
    S.phoneGiven = true;
    endGame("given", "交给别人", "手机离开你的手。屏幕还亮着，停在最近删除。\n\n对方看着那张照片，很久没有说话。\n\n你忽然不知道自己该站在门的哪一边。");
  }

  function destroyEvidence() {
    S.destroyed = true;
    S.photos = S.photos.filter((p) => !p.deleted);
    S.deletedNotes = [];
    flag("keepCg7");
    toast("已彻底删除");
    setTimeout(() => {
      addSms("gushen", { id: "d_des", from: "them", t: clock().hm, text: "你删得掉照片。删不掉闸口。" });
    }, 800);
    if (has("wanToldDoor") || has("wanHere")) {
      setTimeout(() => {
        endGame("accomplice", "共犯", "顾晚看着空白的最近删除，终于松了口气。\n\n她说：这样就好。\n\n第二天，顾深把一段录音寄到了刑侦队。录音里有你的声音，也有她的。");
      }, 2400);
    }
  }

  function terminateEcho() {
    if (!S.echoOpen) { toast("未找到记录开关"); return; }
    S.terminated = true;
    flag("terminated");
    toast("余响：记录终止");
    if (canTrueEnd() && has("confessed")) {
      endGame("qingshi", "青石埠", "天亮以后，东闸的清淤提前结束。\n\n陈屿在闸口找到了沈予宁。\n\n你把余响放回桌面，拨了那个你存了十一天的号码。\n\n这一次，00:23 没有再来。");
    }
  }

  function confess(text) {
    S.confession = text || "";
    if (/推|河|宁|对不起|是我/.test(S.confession)) {
      flag("confessed");
      outsideSay("我听见了。现在去把记录停掉。别开门。", true);
      toast("门外安静了一秒");
    } else toast("门外没有回应");
  }

  function talkDoor(text) {
    S.camTalk = text;
    const x = (text || "").replace(/\s/g, "");
    if (/开门|进来/.test(x)) outsideSay("现在不行。你开了，我们都会停在这一分钟。", true);
    else if (/照片|看见/.test(x)) outsideSay(saw("hallPhoto") ? "那就对了。下一步，看 12 号。" : "先看照片。", true);
    else if (/予宁|宁宁/.test(x)) outsideSay(saw("riverPhoto") ? "她在河里。你把她留在那儿。" : "你还没准备好听这个。", true);
    else if (/你是谁/.test(x)) outsideSay(saw("hallPhoto") || S.loop >= 2 ? "我是没有把话说完的你。" : "看完最近删除再问。", true);
    else if (/推|对不起|是我/.test(x)) confess(text);
    else outsideSay("我听见了。继续找。", false);
    emit("tick");
  }

  function compareVoice(a, b) {
    S.compare = { a, b };
    const pair = [a, b].sort().join("+");
    const fake = ["vm1", "vm4", "cn6"];
    const real = ["vm3", "r1"];
    const hasFake = fake.includes(a) || fake.includes(b);
    const hasReal = real.includes(a) || real.includes(b) || a === "r1" || b === "r1";
    if (hasFake && hasReal) {
      ev("compare");
      toast("底噪不同。有一段是同一条电流声。");
    } else toast("听不出差别，或者还不够。");
  }

  function inspectNote(id) {
    if (id === "n3") ev("noteLie");
    if (id === "n4") ev("noteNoPush");
    if (id === "n5") ev("debt");
    if (id === "nd1") ev("noteDeleted");
    if (id === "n7") ev("proto");
  }

  function inspectCall(id) {
    if (id === "c6") ev("lastCall");
  }

  function inspectMap(day) {
    S.mapDay = day;
    if (day === "12月12日" || day === "宁宁 12月12日") ev("map12");
  }

  function inspectHomeLog() { ev("dryer"); }
  function inspectCal() { ev("calendar"); S.calSeen = true; }
  function inspectWallet() { ev("wallet"); ev("receipt"); S.walletSeen = true; }
  function inspectFind() { S.findSeen = true; ev("find"); }
  function hearVm(id) {
    S.voicemailHeard[id] = true;
    if (id === "vm3") ev("realVm");
    if (id === "vm1" || id === "vm4") ev("fakeVm");
    if (id === "vm5") ev("chenAlibi");
  }
  function hearRec(id) {
    S.recHeard[id] = true;
    if (id === "r1") { ev("riverRec"); flag("heardRiver"); }
    if (id === "r2" || id === "rz") ev("zhou");
    if (id === "r3") ev("proto");
  }

  function openBrowser(page) {
    S.browser.page = page;
    if (page && page.indexOf("echo.lab") >= 0) ev("echoPage");
    if (page && page.indexOf("missing") >= 0) ev("newsMissing");
    if (page && page.indexOf("jiang") >= 0) ev("jiang");
  }

  function searchBrowser(q) {
    S.browser.q = q;
    S.browser.page = "search";
    if (/江晚晴|便利|买烟/.test(q)) {
      S.browser.page = "news.linchuan/missing";
      ev("jiangHint");
    }
    if (/余响|回声|样机/.test(q)) S.browser.page = "echo.lab/about";
    if (/00:23|自己号码/.test(q)) S.browser.page = "forum.night/0023";
  }

  function addJiangContact() {
    if (!D.PEOPLE.jiang) return;
    flag("jiangKnown");
    if (!S.sms.jiang) S.sms.jiang = [];
  }

  function saveSlot(n) {
    const all = loadAll();
    all[n] = { at: Date.now(), state: clone(S) };
    localStorage.setItem(SAVE_KEY, JSON.stringify(all));
    toast("已存档 " + n);
    emit("tick");
  }
  function loadAll() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}"); } catch (e) { return {}; }
  }
  function loadSlot(n) {
    const all = loadAll();
    if (!all[n]) { toast("空档"); return; }
    S = all[n].state;
    emit("tick");
    toast("已读档 " + n);
  }
  function autoSave() {
    try { localStorage.setItem(AUTO_KEY, JSON.stringify({ at: Date.now(), state: S })); } catch (e) {}
  }
  function loadAuto() {
    try {
      const x = JSON.parse(localStorage.getItem(AUTO_KEY) || "null");
      if (x && x.state) { S = x.state; return true; }
    } catch (e) {}
    return false;
  }
  function restart() {
    S = fresh();
    localStorage.removeItem(AUTO_KEY);
    emit("tick");
  }

  function startClock() {
    if (timer) cancelAnimationFrame(timer);
    lastReal = performance.now();
    const loop = (now) => {
      const dt = (now - lastReal) / 1000;
      lastReal = now;
      if (!S.ending && S.screen !== "boot") {
        const scale = (location.search.indexOf("debug=1") >= 0) ? 12 : 3;
        S.t += dt * scale;
        tickEvents();
        if (Math.floor(S.t) % 20 === 0) autoSave();
        emit("clock");
      }
      timer = requestAnimationFrame(loop);
    };
    timer = requestAnimationFrame(loop);
  }

  function boot() {
    const params = new URLSearchParams(location.search);
    if (params.get("continue") === "1") loadAuto();
    startClock();
    emit("tick");
    setTimeout(() => {
      if (!S.fired.sms0) {
        S.t = Math.max(S.t, 1.1);
        tickEvents();
      }
    }, 1200);
    setTimeout(() => {
      if (!S.fired.knock1) {
        S.t = Math.max(S.t, 4.1);
        tickEvents();
      }
    }, 4200);
    setTimeout(() => {
      if (!S.fired.voice1) {
        S.t = Math.max(S.t, 7.1);
        tickEvents();
      }
    }, 7200);
  }

  g.Engine = {
    get S() { return S; },
    set S(v) { S = v; },
    D, PEOPLE: D.PEOPLE, clock, on, emit, boot, fresh,
    unlockTry, openApp, goHome, banner, toast,
    sendSms, sendChat, callPerson, answer, hang, incoming,
    openDoor, remoteUnlock, leaveHome, givePhone, destroyEvidence,
    terminateEcho, confess, talkDoor, compareVoice,
    markPhoto, inspectNote, inspectCall, inspectMap, inspectHomeLog,
    inspectCal, inspectWallet, inspectFind, hearVm, hearRec,
    openBrowser, searchBrowser, addJiangContact,
    saveSlot, loadSlot, loadAll, restart, loadAuto, autoSave,
    evidenceScore, canTrueEnd, has, saw, flag, ev, endGame,
    fireOnce
  };
})(window);
