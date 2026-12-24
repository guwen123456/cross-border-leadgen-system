(function (g) {
  const PEOPLE = {
    self: { id: "self", name: "沈予安", short: "安", color: "#5b6b8a", phone: "13800006023", role: "本机" },
    outside: { id: "outside", name: "门外", short: "门", color: "#3a3a3a", phone: "13800006023", role: "" },
    yuning: { id: "yuning", name: "沈予宁", short: "宁", color: "#c46b8a", phone: "13800006112", role: "妹妹" },
    guwan: { id: "guwan", name: "顾晚", short: "晚", color: "#c47a4a", phone: "13900002817", role: "女友" },
    gushen: { id: "gushen", name: "顾深", short: "深", color: "#4a6a8a", phone: "13700003109", role: "" },
    luheng: { id: "luheng", name: "陆衡", short: "衡", color: "#3d7a62", phone: "13600003044", role: "朋友" },
    mother: { id: "mother", name: "妈", short: "妈", color: "#8a6a4a", phone: "13500005601", role: "家人" },
    chen: { id: "chen", name: "陈屿", short: "陈", color: "#3a5a7a", phone: "13700008819", role: "临川刑侦" },
    zhou: { id: "zhou", name: "周眠", short: "眠", color: "#6a5a8a", phone: "15800003011", role: "301" },
    han: { id: "han", name: "韩朔", short: "韩", color: "#6a6a4a", phone: "13900004520", role: "楼管" },
    sutang: { id: "sutang", name: "苏棠", short: "棠", color: "#4a8a7a", phone: "15100002508", role: "予宁室友" },
    pei: { id: "pei", name: "裴照", short: "裴", color: "#5a5a6a", phone: "18600004200", role: "" },
    jiang: { id: "jiang", name: "江晚晴", short: "晴", color: "#8a5a4a", phone: "15000002216", role: "" },
    unknown: { id: "unknown", name: "未知号码", short: "?", color: "#555", phone: "17000001106", role: "" }
  };

  const CONTACTS = [
    { id: "yuning", note: "宁宁", fav: true },
    { id: "guwan", note: "晚晚", fav: true },
    { id: "mother", note: "紧急联系人", fav: true },
    { id: "luheng", note: "", fav: true },
    { id: "chen", note: "12月13日来电", fav: false },
    { id: "sutang", note: "", fav: false },
    { id: "zhou", note: "楼上？301", fav: false },
    { id: "han", note: "物业", fav: false },
    { id: "gushen", note: "晚晚的哥哥", fav: false },
    { id: "self", note: "我", fav: false }
  ];

  const CALLS = [
    { id: "c1", who: "unknown", dir: "in", time: "昨天 21:06", dur: "留言", miss: false },
    { id: "c2", who: "chen", dir: "in", time: "昨天 19:10", dur: "4分05秒", miss: false },
    { id: "c3", who: "mother", dir: "in", time: "昨天 18:22", dur: "未接", miss: true },
    { id: "c4", who: "guwan", dir: "out", time: "昨天 17:03", dur: "1分12秒", miss: false },
    { id: "c5", who: "luheng", dir: "in", time: "昨天 12:40", dur: "未接", miss: true },
    { id: "c6", who: "yuning", dir: "out", time: "12月12日 21:47", dur: "3分12秒", miss: false },
    { id: "c7", who: "yuning", dir: "in", time: "12月12日 21:51", dur: "未接", miss: true },
    { id: "c8", who: "guwan", dir: "in", time: "12月12日 22:40", dur: "8分22秒", miss: false },
    { id: "c9", who: "mother", dir: "out", time: "12月13日 09:18", dur: "6分41秒", miss: false },
    { id: "c10", who: "chen", dir: "in", time: "12月13日 15:02", dur: "11分08秒", miss: false },
    { id: "c11", who: "sutang", dir: "in", time: "12月13日 16:44", dur: "2分19秒", miss: false },
    { id: "c12", who: "yuning", dir: "out", time: "12月14日 00:11", dur: "未接", miss: true },
    { id: "c13", who: "unknown", dir: "in", time: "12月18日 23:51", dur: "未接", miss: true },
    { id: "c14", who: "mother", dir: "in", time: "12月21日 20:07", dur: "3分50秒", miss: false }
  ];

  const SMS_SEED = {
    self: [
      { id: "s0", from: "them", t: "00:23", text: "一会儿有人敲门，无论他说什么，千万不要开门。" }
    ],
    guwan: [
      { id: "g1", from: "them", t: "昨天 22:14", text: "到家了吗？你今天说话很少。" },
      { id: "g2", from: "me", t: "昨天 22:16", text: "到了。剪片子。" },
      { id: "g3", from: "them", t: "昨天 23:41", text: "早点睡。别再听那些留言。" },
      { id: "g4", from: "them", t: "00:11", text: "你是不是又梦到她了？回我。" }
    ],
    mother: [
      { id: "m1", from: "them", t: "昨天 18:20", text: "安安，宁宁的电话又打不通。你再问问苏棠。" },
      { id: "m2", from: "me", t: "昨天 18:31", text: "我问了。她可能换号了。" },
      { id: "m3", from: "them", t: "12月21日 20:10", text: "妈今天又接到宁宁了。她说她很好，让我别找。声音像，又不太像。" }
    ],
    chen: [
      { id: "p1", from: "them", t: "昨天 19:02", text: "沈先生，我是陈屿。方便的话回个电话，还是12号晚上的事。" },
      { id: "p2", from: "me", t: "昨天 19:08", text: "我在家。可以打。" }
    ],
    luheng: [
      { id: "l1", from: "them", t: "昨天 12:38", text: "晚上出来喝一杯？你别一个人闷着。" },
      { id: "l2", from: "me", t: "昨天 13:02", text: "不去了。" }
    ],
    sutang: [
      { id: "t1", from: "them", t: "昨天 18:44", text: "予安哥，寻人启事我又转了一次。宁宁要是联系你，求你告诉我。" },
      { id: "t2", from: "me", t: "昨天 19:20", text: "好。" }
    ],
    unknown: [
      { id: "u1", from: "them", t: "昨天 21:06", text: "哥，我在梧桐里。他们把我关在你楼下的储物间。别报警，报警他们会杀我。" }
    ],
    han: [
      { id: "h1", from: "them", t: "12月20日 09:12", text: "302，地下储物间B2-12不是你租的吧？登记的是别人。最近老有人下去。" }
    ],
    zhou: [
      { id: "z1", from: "them", t: "12月13日 08:02", text: "你们昨晚是不是吵架了？我两点才睡着。" }
    ]
  };

  const CHAT_SEED = {
    guwan: [
      { id: "cg1", from: "them", t: "12月11日 21:08", text: "明天你真的要跟宁宁吃饭？她最近说话好冲。" },
      { id: "cg2", from: "me", t: "12月11日 21:10", text: "她约的。没事。" },
      { id: "cg3", from: "them", t: "12月12日 21:29", text: "谈完了告诉我。我在附近。" },
      { id: "cg4", from: "me", t: "12月12日 22:31", text: "回家了。" },
      { id: "cg5", from: "them", t: "12月12日 22:33", text: "我上来。" },
      { id: "cg6", from: "them", t: "12月13日 03:40", text: "照片我帮你清了。别再打开相册。" },
      { id: "cg7", from: "them", t: "12月13日 03:41", text: "你没有推她。你们只是吵架。她自己走的。记住。", recalled: false },
      { id: "cg8", from: "me", t: "12月13日 03:44", text: "……" },
      { id: "cg9", from: "them", t: "昨天 23:50", text: "睡了吗" }
    ],
    luheng: [
      { id: "cl1", from: "them", t: "12月13日 11:02", text: "警察问我12号晚上你在哪。晚晚让我说你在我那儿。我没说。" },
      { id: "cl2", from: "me", t: "12月13日 11:20", text: "你为什么不帮我。" },
      { id: "cl3", from: "them", t: "12月13日 11:21", text: "因为你自己都说不清你在哪。" }
    ],
    yuning: [
      { id: "cn1", from: "them", t: "12月11日 19:02", text: "生日快乐这种话我懒得说。钱的事，明天当面讲。" },
      { id: "cn2", from: "me", t: "12月11日 19:40", text: "什么钱。" },
      { id: "cn3", from: "them", t: "12月12日 21:30", text: "我去找他谈清楚。" },
      { id: "cn4", from: "me", t: "12月13日 09:02", text: "你在哪。" },
      { id: "cn5", from: "me", t: "12月14日 00:12", text: "接电话。" },
      { id: "cn6", from: "them", t: "12月18日 23:51", text: "哥，我没事。别找我。" }
    ],
    gushen: [
      { id: "cd1", from: "them", t: "12月16日 22:08", text: "予安，宁宁的声音样本你还有吗。我想做降噪。" },
      { id: "cd2", from: "me", t: "12月16日 22:40", text: "你要这个干什么。" },
      { id: "cd3", from: "them", t: "12月16日 22:41", text: "帮阿姨。她总说接到宁宁电话。" }
    ],
    sutang: [
      { id: "cs1", from: "them", t: "12月12日 21:18", text: "宁宁出门了，说去见你。她把存折拍给我看过，少了八万六。" },
      { id: "cs2", from: "them", t: "12月13日 10:11", text: "她一夜没回。你到底跟她说了什么？" }
    ],
    mother: [
      { id: "cm1", from: "them", t: "12月13日 09:10", text: "宁宁没回家。你昨晚不是跟她吃饭吗？" },
      { id: "cm2", from: "me", t: "12月13日 09:16", text: "她说她先走。我以为她回宿舍。" }
    ],
    family: [
      { id: "cf1", from: "them", t: "12月13日 09:12", text: "妈：安安你说实话，宁宁是不是生你气了？" }
    ]
  };

  const NOTES = [
    { id: "n1", title: "剪辑进度", time: "昨天 20:11", body: "《河岸》粗剪到 14:20。缺一段环境声。今晚补录。", locked: false },
    { id: "n2", title: "购物", time: "12月20日", body: "电池、方便面、烟。别买酒。", locked: false },
    { id: "n3", title: "给妈的说辞", time: "12月13日 08:50", body: "她约我吃饭。吃完她说想走走。我先回家。之后没再联系。", locked: false },
    { id: "n4", title: "备忘", time: "12月13日 03:18", body: "我没有推她。", locked: false },
    { id: "n5", title: "宁宁", time: "12月10日", body: "存折的事她发现了。先拖过生日。", locked: false },
    { id: "n6", title: "密码", time: "12月1日", body: "常用的都试过了。宁宁的生日她自己也用来锁相册。", locked: false },
    { id: "n7", title: "Untitled", time: "昨天 23:58", body: "楼下那部手机跟我的一样。它叫我上去。", locked: false }
  ];

  const NOTES_DELETED = [
    { id: "nd1", title: "12月12日", time: "12月13日 03:22", body: "青石埠。她说要把钱的事告诉妈。石头是湿的。我伸手的时候她在后退。晚晚在对岸。", locked: false }
  ];

  const PHOTOS = [
    { id: "p_self", album: "人物", title: "侧脸", time: "12月2日 18:22", loc: "梧桐里", kind: "self", deleted: false },
    { id: "p_door", album: "截屏", title: "门镜截屏", time: "今天 00:22", loc: "梧桐里 17号", kind: "hall", deleted: true },
    { id: "p_river", album: "最近项目", title: "IMG_1212", time: "12月12日 21:58", loc: "临川河 青石埠", kind: "river", deleted: true },
    { id: "p_wet", album: "最近项目", title: "玄关", time: "12月12日 22:29", loc: "302", kind: "wet", deleted: true },
    { id: "p_proto", album: "截屏", title: "样机", time: "昨天 23:56", loc: "B2-12", kind: "proto", deleted: true },
    { id: "p_sis", album: "人物", title: "宁宁", time: "12月11日 16:02", loc: "宿舍", kind: "sis", deleted: false },
    { id: "p_couple", album: "人物", title: "晚晚", time: "12月11日 19:40", loc: "南巷", kind: "couple", deleted: false },
    { id: "p_receipt", album: "票据", title: "小票", time: "12月12日 21:41", loc: "埠口便利", kind: "receipt", deleted: false },
    { id: "p_store", album: "最近项目", title: "储物间", time: "昨天 23:52", loc: "B2-12", kind: "store", deleted: false },
    { id: "p_night", album: "最近项目", title: "楼道", time: "昨天 23:49", loc: "梧桐里", kind: "stair", deleted: false },
    { id: "p_scarf", album: "最近项目", title: "河边", time: "12月14日 07:12", loc: "青石埠", kind: "scarf", deleted: false },
    { id: "p_home", album: "最近项目", title: "客厅", time: "12月8日 21:00", loc: "302", kind: "home", deleted: false }
  ];

  const BROWSER_HISTORY = [
    { t: "今天 00:18", q: "门镜 历史 删除", url: "local.cam/history" },
    { t: "昨天 23:59", q: "两部一样的手机 互相呼叫", url: "search.wild/q=clone-phone" },
    { t: "昨天 21:10", q: "梧桐里 储物间", url: "search.wild/q=wutong-storage" },
    { t: "12月18日 23:55", q: "声音合成 能骗过家人吗", url: "search.wild/q=voice-clone" },
    { t: "12月14日 07:20", q: "临川河 青石埠 围巾", url: "news.linchuan/river-scarf" },
    { t: "12月13日 03:12", q: "溺水 多久能被发现", url: "search.wild/q=drown-time" },
    { t: "12月13日 03:14", q: "如何删除 iCloud 照片 最近删除", url: "search.wild/q=icloud-delete" },
    { t: "12月13日 03:16", q: "过失 和 故意 区别", url: "search.wild/q=law" },
    { t: "12月12日 21:20", q: "青石埠 怎么走", url: "map.local/qingshi" },
    { t: "12月9日 11:02", q: "回声实验室 裴照", url: "echo.lab/about" }
  ];

  const BROWSER_PAGES = {
    "news.linchuan/missing": {
      title: "临川夜报",
      h: "女青年失联第11天 家属发布寻人",
      body: "沈予宁，24岁，12月12日晚离家后失联。最后一次可靠出现是当晚九点半离开合租屋。警方已立案查找。知情者请联系临川刑侦陈警官。\n\n评论：\n江晚晴：12号晚上我在埠口便利店值班。有人来买烟。我跟警察说过。\n苏棠：她不是会不告而别的人。\n匿名：河里的事别乱讲。"
    },
    "news.linchuan/river-scarf": {
      title: "临川夜报",
      h: "青石埠拾获女式围巾 尚未确认归属",
      body: "12月14日清晨，环卫在青石埠台阶下拾到一条灰色围巾。警方称与失踪案关联性仍在核查。现场湿滑，夜间照明不足。\n\n评论关闭。"
    },
    "echo.lab/about": {
      title: "回声实验室",
      h: "余响 · 封闭声学记忆原型",
      body: "余响用于在限定空间内采集并回放一段完整的生活切片。样机编号 YX-07。对外说明：仅供科研。\n\n内部备注（缓存页）：当同一声纹在相邻空间同时出现，缓冲锁会把切片钉在 00:23–01:10。解除条件：单声纹、完整自述、终止记录。\n\n样机保管人：顾深。"
    },
    "search.wild/q=drown-time": {
      title: "野渡搜索",
      h: "溺水 多久能被发现",
      body: "冬季水温低，遗体下沉后可能被下游闸口拦住。搜索建议覆盖青石埠至东闸。\n\n相关：如何判断衣物浸泡时间。"
    },
    "search.wild/q=icloud-delete": {
      title: "野渡搜索",
      h: "如何删除 iCloud 照片 最近删除",
      body: "删除后仍会在「最近删除」保留 30 天。彻底清除需进入该相册。"
    },
    "search.wild/q=voice-clone": {
      title: "野渡搜索",
      h: "声音合成 能骗过家人吗",
      body: "短句可以。长对话容易露出同一底噪。回声实验室公开演示用过 60Hz 电流声。"
    },
    "search.wild/q=clone-phone": {
      title: "野渡搜索",
      h: "两部一样的手机 互相呼叫",
      body: "若设备做了号码镜像，来电显示会是本机号码。常见于样机调试，不常见于消费机。"
    },
    "search.wild/q=wutong-storage": {
      title: "野渡搜索",
      h: "梧桐里 储物间",
      body: "梧桐里 17 号地下二层储物间对外出租。B2-12 登记业主信息未公开。"
    },
    "search.wild/q=law": {
      title: "野渡搜索",
      h: "过失 和 故意 区别",
      body: "争执中推搡致人落水，需结合主观心态与事后行为判断。"
    },
    "map.local/qingshi": {
      title: "本地地图",
      h: "青石埠",
      body: "临川河东岸台阶。从梧桐里步行约 19 分钟。夜间少人。"
    },
    "local.cam/history": {
      title: "门镜",
      h: "历史记录",
      body: "请在门镜应用内查看。网页端无法调取本机录像。"
    },
    "forum.night/0023": {
      title: "夜航论坛",
      h: "有人在 00:23 收到自己号码的短信",
      body: "楼主已注销。二楼：别开门。三楼：那不是你。帖子缓存于昨天 23:12，发帖时间显示为 01:08。时间戳比发帖更晚。"
    }
  };

  const NEWS = [
    { id: "nw1", src: "临川夜报", t: "昨天 18:40", title: "女青年失联第11天 家属发布寻人", page: "news.linchuan/missing" },
    { id: "nw2", src: "临川夜报", t: "12月14日 09:10", title: "青石埠拾获女式围巾 尚未确认归属", page: "news.linchuan/river-scarf" },
    { id: "nw3", src: "城东晨讯", t: "12月19日 07:40", title: "东闸冬季清淤提前 发现物将移交警方", page: "news.linchuan/river-scarf" },
    { id: "nw4", src: "科技薄暮", t: "12月8日 12:00", title: "回声实验室完成余响封闭测试", page: "echo.lab/about" },
    { id: "nw5", src: "临川夜报", t: "今天 00:40", title: "城东夜间信号不稳 运营商称正在排查", live: true }
  ];

  const SOCIAL = [
    { id: "so1", who: "sutang", t: "昨天 18:40", text: "予宁失联第11天。她走的时候只带了手机。求扩散。", img: "sis" },
    { id: "so2", who: "guwan", t: "12月11日 20:02", text: "有些夜晚适合把话说慢一点。", img: "couple" },
    { id: "so3", who: "yuning", t: "12月11日 17:22", text: "有些账，拖不过这个冬天。", img: null },
    { id: "so4", who: "luheng", t: "12月13日 22:18", text: "人要是还在，不会让所有人一起撒谎。", img: null },
    { id: "so5", who: "zhou", t: "12月13日 08:11", text: "失眠的人会听见整栋楼。", img: null },
    { id: "so6", who: "gushen", t: "12月15日 01:02", text: "声音可以回来。人呢。", img: null },
    { id: "so7", who: "mother", t: "12月21日 20:30", text: "宁宁来电话了。她让我别担心。我还是担心。", img: null }
  ];

  const CAL = [
    { d: "12月11日", title: "宁宁生日", note: "她不想过。只要我把钱说清楚。" },
    { d: "12月12日", title: "和宁见面", note: "已编辑。原标题：青石埠。现标题：加班剪辑。" },
    { d: "12月13日", title: "报警 失踪", note: "派出所。陈屿。" },
    { d: "12月18日", title: "未知来电", note: "未接。" },
    { d: "昨天", title: "交片《河岸》", note: "未完成。" },
    { d: "今天", title: "00:23", note: "无标题。创建于 昨天 01:08。" }
  ];

  const ALARMS = [
    { id: "a1", time: "00:23", label: "不要开", on: true },
    { id: "a2", time: "07:30", label: "起床", on: false },
    { id: "a3", time: "21:47", label: "回电话", on: false }
  ];

  const MAP_DAYS = {
    "今天": [
      { t: "00:23", place: "梧桐里 17号 302", note: "本机" }
    ],
    "昨天": [
      { t: "19:10", place: "梧桐里 302", note: "通话" },
      { t: "21:06", place: "梧桐里 302", note: "本机静止" },
      { t: "23:18", place: "梧桐里 17号 大堂", note: "离开住所" },
      { t: "23:40", place: "地下二层 B2", note: "停留 11 分钟" },
      { t: "23:51", place: "梧桐里 302", note: "返回" }
    ],
    "12月12日": [
      { t: "21:32", place: "梧桐里 302", note: "离开" },
      { t: "21:41", place: "埠口便利", note: "停留 3 分钟" },
      { t: "21:50", place: "临川河 青石埠", note: "到达" },
      { t: "22:10", place: "临川河 青石埠", note: "离开" },
      { t: "22:28", place: "梧桐里 302", note: "返回" }
    ],
    "宁宁 12月12日": [
      { t: "21:30", place: "合租屋", note: "沈予宁的手机" },
      { t: "21:47", place: "青石埠附近", note: "通话中" },
      { t: "22:04", place: "临川河 青石埠", note: "最后定位，之后离线" }
    ]
  };

  const HOME_LOG = [
    { t: "12月12日 21:32", text: "门锁 开启 外出" },
    { t: "12月12日 22:28", text: "门锁 开启 返回" },
    { t: "12月12日 22:31", text: "烘干机 启动 46分钟" },
    { t: "12月12日 22:35", text: "门锁 开启 访客" },
    { t: "昨天 23:18", text: "门锁 开启 外出" },
    { t: "昨天 23:51", text: "门锁 开启 返回" },
    { t: "今天 00:22", text: "门镜 移动侦测" }
  ];

  const VOICEMAILS = [
    { id: "vm1", who: "unknown", t: "昨天 21:06", dur: "0:17", real: false, text: "哥，我在梧桐里。他们把我关在你楼下的储物间。别报警，报警他们会杀我。" },
    { id: "vm2", who: "mother", t: "昨天 18:22", dur: "0:22", real: true, text: "安安，妈又梦见宁宁站在河边。你要是知道什么，回来跟妈说。" },
    { id: "vm3", who: "yuning", t: "12月12日 21:46", dur: "0:11", real: true, text: "我到了。你要是不敢来，我就把存折给妈看。" },
    { id: "vm4", who: "unknown", t: "12月18日 23:51", dur: "0:08", real: false, text: "哥，我没事。别找我。" },
    { id: "vm5", who: "chen", t: "12月13日 15:02", dur: "0:19", real: true, text: "沈先生，12号晚上九点到十点，你的手机在青石埠。你之前说你在家。" }
  ];

  const RECS = [
    { id: "r1", title: "河边环境", t: "12月12日 21:57", dur: "1:12", tag: "风、水、争执", text: "（风声）女声：你要是还当我是你妹，就把钱还回来。不然我今晚就告诉妈。男声：宁宁你听我——（撞击，水声）" },
    { id: "r2", title: "未命名", t: "12月12日 22:36", dur: "0:24", tag: "室内", text: "女声：你身上怎么这么湿。男声：下雨。女声：今晚没下雨。" },
    { id: "r3", title: "储物间", t: "昨天 23:52", dur: "0:16", tag: "地下", text: "（电流声）女声：哥，上来。把那部手机带上去。别让晚晚看见。" },
    { id: "r4", title: "备忘录音", t: "12月13日 03:19", dur: "0:07", tag: "自述", text: "我没有推她。我没有推她。" }
  ];

  const FILES = [
    { id: "f1", name: "河岸_粗剪.proj", meta: "昨天 20:11 · 2.4 GB", hidden: false },
    { id: "f2", name: "欠款协议_裴照.pdf", meta: "11月2日 · 86,000", hidden: false },
    { id: "f3", name: "寻人启事.jpg", meta: "12月13日", hidden: false },
    { id: "f4", name: "给妈的说辞.txt", meta: "12月13日", hidden: false },
    { id: "f5", name: ".yx07", meta: "样机日志", hidden: true, pin: "0312" },
    { id: "f6", name: "声纹比对.txt", meta: "需从留言导出", hidden: true, pin: "0312" }
  ];

  const ECHO_LOG = [
    "YX-07 缓冲锁 启动",
    "切片窗口 00:23:00 — 01:10:00",
    "主声纹 沈予安  镜像号码 13800006023",
    "警告 相邻空间检出同一声纹",
    "规则 双声纹不得同室",
    "规则 切片结束时未解除则回卷",
    "回卷保留 物理写入 相册删除项 备忘录 电量损耗",
    "解除 单声纹 + 完整自述 + 终止记录",
    "保管 顾深  所有权 裴照"
  ];

  const WALLET = [
    { t: "12月12日 21:41", name: "埠口便利", amt: "-26.00", note: "香烟" },
    { t: "12月12日 18:02", name: "转账 沈予宁", amt: "失败", note: "余额不足" },
    { t: "12月10日 11:20", name: "转账 沈予宁", amt: "-200.00", note: "生日" },
    { t: "11月2日 16:40", name: "回声实验室", amt: "-5000.00", note: "分期" },
    { t: "昨天 23:12", name: "梧桐里物业", amt: "-0.00", note: "门禁刷新" }
  ];

  const SCREEN_TIME = [
    { t: "今天 00:22", app: "门镜", dur: "1分钟" },
    { t: "今天 00:18", app: "相册", dur: "2分钟" },
    { t: "昨天 23:51", app: "录音", dur: "4分钟" },
    { t: "昨天 21:06", app: "电话", dur: "留言" }
  ];

  g.GAME_DATA = {
    PEOPLE, CONTACTS, CALLS, SMS_SEED, CHAT_SEED, NOTES, NOTES_DELETED, PHOTOS,
    BROWSER_HISTORY, BROWSER_PAGES, NEWS, SOCIAL, CAL, ALARMS, MAP_DAYS, HOME_LOG,
    VOICEMAILS, RECS, FILES, ECHO_LOG, WALLET, SCREEN_TIME,
    PIN: "0023",
    ALBUM_PIN: "1212",
    HIDDEN_PIN: "0312",
    LOOP_END: 47 * 60,
    START_BAT: 23
  };
})(window);
