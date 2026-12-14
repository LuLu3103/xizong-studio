/* ==========================================================================
   作文批改模块
   OpenAI 兼容接口 · 流式输出 · 多模态图片 · 结构化结果 · 历史与草稿
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Store, KEYS, Settings, Toast, pageHead } = XZ;

  const DEFAULT_PROMPT = global.XZ_PROMPT || '请批改下面的考研英语作文。';

  const BUILTIN_PROVIDERS = [
    { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1' },
    { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
    { id: 'qwen', name: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
    { id: 'zhipu', name: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4' },
    { id: 'moonshot', name: 'Kimi', baseUrl: 'https://api.moonshot.cn/v1' },
    { id: 'siliconflow', name: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1' }
  ];

  /* ======================= 数据层 ======================= */
  function blankProvider() {
    return { id: 'none', name: '未选择服务商', baseUrl: '', apiKey: '', models: [], model: '', selected: [], builtin: false };
  }

  /** 服务商可选模型池：以 selected 为准，兼容只有 model 的旧数据 */
  function selectedOf(p) {
    if (!p) return [];
    if (Array.isArray(p.selected) && p.selected.length) return p.selected.slice();
    return p.model ? [p.model] : [];
  }

  function essayStore() {
    const raw = Store.get(KEYS.essay, null);
    /* 首次使用：预置内置服务商 */
    if (!raw || typeof raw !== 'object') {
      const d = { providers: freshBuiltins(), activeId: 'deepseek', history: [], prompt: DEFAULT_PROMPT };
      Store.set(KEYS.essay, d);
      return d;
    }
    const d = raw;
    /* 允许用户删光服务商，不再自动补回 */
    if (!Array.isArray(d.providers)) d.providers = [];
    d.providers.forEach((p) => {
      if (!Array.isArray(p.selected)) p.selected = p.model ? [p.model] : [];
    });
    if (d.providers.length && (!d.activeId || !d.providers.some((p) => p.id === d.activeId))) {
      d.activeId = d.providers[0].id;
    }
    if (!Array.isArray(d.history)) d.history = [];
    if (typeof d.prompt !== 'string' || !d.prompt.trim()) d.prompt = DEFAULT_PROMPT;
    return d;
  }

  function saveEssayStore(d) {
    Store.set(KEYS.essay, d);
    /* 作文历史与服务商配置也参与云同步（合并策略在 core.js 里） */
    try { XZ.Cloud.queueSave('essay'); } catch (e) {}
  }

  function activeProvider() {
    const d = essayStore();
    if (!d.providers.length) return blankProvider();
    return d.providers.find((p) => p.id === d.activeId) || d.providers[0];
  }

  function draftStore() {
    const d = Store.get(KEYS.draft, {});
    return d && typeof d === 'object' ? d : {};
  }
  function saveDraft(patch) {
    const d = Object.assign(draftStore(), patch || {});
    Store.set(KEYS.draft, d);
  }

  /* ======================= 图片媒体库（IndexedDB） =======================
     图片 base64 体积很大，塞进 localStorage 很快会撞上 5MB 配额（一张手机照片就可能超）。
     现在 localStorage 的草稿 / 历史只保存图片引用 id，真正的图片数据放进 IndexedDB。
     不支持 IndexedDB 的环境（个别 file:// 场景）自动退化为内存缓存：本页仍可用，刷新后需重新添加。 */
  const Media = (function () {
    const DB_NAME = 'xz-media';
    const STORE = 'images';
    const mem = new Map();       /* id -> dataURL（读取缓存，也是无 IDB 时的兜底） */
    let dbp = null;
    let broken = false;

    function supported() { return !broken && typeof indexedDB !== 'undefined'; }

    function open() {
      if (!supported()) return Promise.resolve(null);
      if (dbp) return dbp;
      dbp = new Promise((resolve) => {
        let req;
        try { req = indexedDB.open(DB_NAME, 1); } catch (e) { broken = true; resolve(null); return; }
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        };
        req.onsuccess = () => { resolve(req.result); };
        req.onerror = () => { broken = true; resolve(null); };
        req.onblocked = () => {};
      });
      return dbp;
    }

    function run(mode, fn) {
      return open().then((db) => {
        if (!db) return null;
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(STORE, mode);
            const req = fn(tx.objectStore(STORE));
            tx.oncomplete = () => resolve(req ? req.result : null);
            tx.onerror = () => resolve(null);
            tx.onabort = () => resolve(null);
          } catch (e) { resolve(null); }
        });
      }).catch(() => null);
    }

    async function put(data, id) {
      const key = id || ('img-' + XZ.uid());
      mem.set(key, data);
      await run('readwrite', (s) => s.put({ id: key, data: data, at: Date.now() }));
      return key;
    }

    async function get(id) {
      if (!id) return '';
      if (mem.has(id)) return mem.get(id);
      const row = await run('readonly', (s) => s.get(id));
      const data = row && typeof row.data === 'string' ? row.data : '';
      if (data) mem.set(id, data);
      return data;
    }

    /* 同步读取已缓存的图片（渲染时用；没缓存则返回空串，调用方先 await get） */
    function peek(id) {
      if (!id) return '';
      if (id.indexOf('data:') === 0) return id;
      return mem.get(id) || '';
    }

    async function keys() {
      const list = await run('readonly', (s) => s.getAllKeys());
      return Array.isArray(list) ? list.map(String) : [];
    }

    async function remove(ids) {
      const arr = Array.isArray(ids) ? ids : [ids];
      arr.forEach((id) => mem.delete(id));
      await run('readwrite', (s) => { arr.forEach((id) => s.delete(id)); });
    }

    /* 清理不再被任何草稿 / 历史引用到的图片 */
    async function prune(keepSet) {
      const all = new Set(await keys());
      mem.forEach((_, id) => all.add(id));
      const drop = Array.from(all).filter((id) => !keepSet.has(id));
      if (!drop.length) return 0;
      drop.forEach((id) => mem.delete(id));
      await run('readwrite', (s) => { drop.forEach((id) => s.delete(id)); });
      return drop.length;
    }

    return { put, get, peek, keys, remove, prune, supported };
  })();

  /* 草稿里的图片引用：新版是 imageIds / questionImageIds；兼容旧版的 images / questionImages */
  function draftRefs(draft, kind) {
    const src = draft && typeof draft === 'object' ? draft : {};
    const idsKey = kind === 'question' ? 'questionImageIds' : 'imageIds';
    const legacyKey = kind === 'question' ? 'questionImages' : 'images';
    const out = [];
    const push = (v) => { if (typeof v === 'string' && v) out.push(v); };
    if (Array.isArray(src[idsKey])) src[idsKey].forEach(push);
    if (Array.isArray(src[legacyKey])) src[legacyKey].forEach(push);
    return out;
  }

  function setDraftRefs(kind, refs) {
    const draft = draftStore();
    if (kind === 'question') { draft.questionImageIds = refs.slice(); delete draft.questionImages; }
    else { draft.imageIds = refs.slice(); delete draft.images; }
    return Store.set(KEYS.draft, draft);
  }

  function draftHasContent(draft) {
    return !!(draft && (draft.essay || draft.question || draftRefs(draft, 'essay').length || draftRefs(draft, 'question').length));
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('图片读取失败'));
      reader.readAsDataURL(file);
    });
  }

  async function resolveRef(ref) {
    if (typeof ref !== 'string' || !ref) return '';
    if (ref.indexOf('data:') === 0) return ref;
    return Media.get(ref);
  }

  async function resolveRefs(refs) {
    const out = [];
    for (let i = 0; i < (refs || []).length; i++) {
      const data = await resolveRef(refs[i]);
      if (data) out.push(data);
    }
    return out;
  }

  function mediaSrc(ref) {
    return Media.peek(ref);
  }

  /* 旧版把图片 base64 直接存在 localStorage：启动后自动搬到 IndexedDB，把 localStorage 腾出来 */
  async function migrateImageFields(obj) {
    let moved = 0;
    const pairs = [['images', 'imageIds'], ['questionImages', 'questionImageIds']];
    for (let k = 0; k < pairs.length; k++) {
      const legacyKey = pairs[k][0];
      const idsKey = pairs[k][1];
      if (!Array.isArray(obj[legacyKey])) continue;
      const ids = Array.isArray(obj[idsKey]) ? obj[idsKey].filter((x) => typeof x === 'string' && x) : [];
      const legacy = obj[legacyKey];
      for (let i = 0; i < legacy.length; i++) {
        const v = legacy[i];
        if (typeof v !== 'string' || !v) continue;
        if (v.indexOf('data:') === 0) {
          const id = 'img-' + XZ.uid();
          await Media.put(v, id);
          ids.push(id);
          moved++;
        } else if (ids.indexOf(v) < 0) {
          ids.push(v);
        }
      }
      obj[idsKey] = ids;
      delete obj[legacyKey];
    }
    return moved;
  }

  function persistAfterMigrate(key, value) {
    if (Store.set(key, value)) return true;
    /* 配额仍然紧张时，先移除旧的超大值再写精简后的版本 */
    Store.remove(key);
    return Store.set(key, value);
  }

  let mediaReadyPromise = null;
  function ensureMediaReady() {
    if (!mediaReadyPromise) mediaReadyPromise = migrateLegacyMedia();
    return mediaReadyPromise;
  }

  async function migrateLegacyMedia() {
    let moved = 0;
    try {
      const draft = Store.get(KEYS.draft, null);
      if (draft && typeof draft === 'object' && (Array.isArray(draft.images) || Array.isArray(draft.questionImages))) {
        moved += await migrateImageFields(draft);
        persistAfterMigrate(KEYS.draft, draft);
      }
      const es = Store.get(KEYS.essay, null);
      if (es && typeof es === 'object') {
        let changed = false;
        const recs = [].concat(Array.isArray(es.history) ? es.history : [], Array.isArray(es.drafts) ? es.drafts : []);
        for (let i = 0; i < recs.length; i++) {
          const r = recs[i];
          if (!r || typeof r !== 'object') continue;
          if (Array.isArray(r.images) || Array.isArray(r.questionImages)) {
            moved += await migrateImageFields(r);
            changed = true;
          }
        }
        if (changed) persistAfterMigrate(KEYS.essay, es);
      }
      const bak = Store.get(KEYS.autobak, null);
      if (bak && typeof bak === 'object' && bak.data) {
        let changed = false;
        const dk = bak.data.draft;
        if (dk && typeof dk === 'object' && (Array.isArray(dk.images) || Array.isArray(dk.questionImages))) {
          moved += await migrateImageFields(dk);
          changed = true;
        }
        const be = bak.data.essay;
        if (be && typeof be === 'object') {
          const recs = [].concat(Array.isArray(be.history) ? be.history : [], Array.isArray(be.drafts) ? be.drafts : []);
          for (let i = 0; i < recs.length; i++) {
            const r = recs[i];
            if (!r || typeof r !== 'object') continue;
            if (Array.isArray(r.images) || Array.isArray(r.questionImages)) {
              moved += await migrateImageFields(r);
              changed = true;
            }
          }
        }
        if (changed) persistAfterMigrate(KEYS.autobak, bak);
      }
    } catch (e) { console.warn('迁移旧作文图片失败', e); }
    if (moved > 0) {
      try { Toast.show('已把 ' + moved + ' 张作文图片移入本地图片库，释放了存储空间', 'ok'); } catch (e) {}
      try {
        if (global.App && typeof global.App.refresh === 'function' && /writing/.test(String(location.hash || ''))) global.App.refresh();
      } catch (e) {}
    }
    return moved;
  }

  function collectMediaRefs() {
    const keep = new Set();
    const add = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((x) => { if (typeof x === 'string' && x && x.indexOf('data:') !== 0) keep.add(x); });
    };
    const draft = draftStore();
    add(draft.imageIds); add(draft.questionImageIds); add(draft.images); add(draft.questionImages);
    const es = Store.get(KEYS.essay, null) || {};
    [].concat(Array.isArray(es.history) ? es.history : [], Array.isArray(es.drafts) ? es.drafts : []).forEach((r) => {
      if (!r) return;
      add(r.imageIds); add(r.questionImageIds); add(r.images); add(r.questionImages);
    });
    const bak = Store.get(KEYS.autobak, null);
    if (bak && bak.data) {
      const d = bak.data.draft || {};
      add(d.imageIds); add(d.questionImageIds); add(d.images); add(d.questionImages);
      const e = bak.data.essay || {};
      [].concat(Array.isArray(e.history) ? e.history : [], Array.isArray(e.drafts) ? e.drafts : []).forEach((r) => {
        if (!r) return;
        add(r.imageIds); add(r.questionImageIds); add(r.images); add(r.questionImages);
      });
    }
    return keep;
  }

  async function pruneMedia() {
    try { await ensureMediaReady(); await Media.prune(collectMediaRefs()); } catch (e) {}
  }

  /* ======================= API ======================= */
  function endpointOf(baseUrl) {
    const base = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('请先在设置里填写接口地址');
    if (!/^https?:\/\//i.test(base)) throw new Error('接口地址需要以 http:// 或 https:// 开头');
    if (/\/chat\/completions$/i.test(base)) return base;
    return base + '/chat/completions';
  }

  function friendlyError(status, detail) {
    if (status === 401 || status === 403) return 'API Key 无效或没有访问权限，请在设置里检查';
    if (status === 404) return '接口地址或模型名称不正确（404）';
    if (status === 429) return '请求过于频繁或账户额度不足（429）';
    if (status === 400) return '请求被拒绝（400），可能是模型名称或参数不正确';
    if (status >= 500) return '服务商暂时不可用（' + status + '），请稍后再试';
    return '请求失败（' + status + '）' + (detail ? '：' + String(detail).slice(0, 120) : '');
  }

  function buildMessages(opts) {
    const prompt = String(opts.prompt || DEFAULT_PROMPT);
    const essay = String(opts.essay || '').trim();
    const question = String(opts.question || '').trim();
    const essayImages = Array.isArray(opts.images) ? opts.images : [];
    const questionImages = Array.isArray(opts.questionImages) ? opts.questionImages : [];
    const hasImages = essayImages.length + questionImages.length > 0;

    const parts = [{ type: 'text', text: '请批改下面这篇考研英语作文。' }];

    if (questionImages.length) {
      parts.push({ type: 'text', text: '【题目图片】下面 ' + questionImages.length + ' 张图片是作文题目或要求，请先准确识别其中的文字。' });
      questionImages.forEach((url) => parts.push({ type: 'image_url', image_url: { url: url } }));
      if (question) parts.push({ type: 'text', text: '【题目文字补充】\n' + question });
    } else {
      parts.push({ type: 'text', text: '【题目】\n' + (question || '（学生未提供题目，请根据作文内容推断主题，并在评语中说明）') });
    }

    if (essay) parts.push({ type: 'text', text: '【学生作文（文本）】\n' + essay });

    if (essayImages.length) {
      parts.push({ type: 'text', text: '【学生作文（图片）】作文正文在下面 ' + essayImages.length + ' 张图片里，请先逐字识别文字再批改。' });
      essayImages.forEach((url) => parts.push({ type: 'image_url', image_url: { url: url } }));
    } else if (!essay) {
      parts.push({ type: 'text', text: '（学生没有提供作文文字或图片）' });
    }

    const system = hasImages
      ? prompt + '\n\n补充要求：用户提供了图片（题目图片和/或作文图片），请先准确识别图片中的手写或印刷文字，再进行批改；如果题目图片与文字不一致，以图片中的要求为准。'
      : prompt;

    return [
      { role: 'system', content: system },
      { role: 'user', content: hasImages ? parts : parts.map((p) => p.text).join('\n\n') }
    ];
  }

  async function chatCompletion(opts) {
    const url = endpointOf(opts.baseUrl);
    const apiKey = String(opts.apiKey || '').trim();
    if (!apiKey) throw new Error('还没有填写 API Key，请先到「设置」里配置');

    const payload = { model: opts.model, messages: opts.messages, stream: !!opts.onDelta };
    if (typeof opts.temperature === 'number') payload.temperature = opts.temperature;
    if (opts.maxTokens) payload.max_tokens = opts.maxTokens;

    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
        body: JSON.stringify(payload),
        signal: opts.signal
      });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      throw new Error('网络连接失败：无法访问接口地址。请检查网络，或确认该服务商允许浏览器直接调用（跨域）。');
    }

    if (!res.ok) {
      let detail = '';
      try {
        const raw = await res.text();
        try {
          const j = JSON.parse(raw);
          detail = (j.error && (j.error.message || j.error.code)) || j.message || raw;
        } catch (e2) { detail = raw; }
      } catch (e3) {}
      throw new Error(friendlyError(res.status, detail));
    }

    const ct = res.headers.get('content-type') || '';
    const canStream = !!opts.onDelta && !!res.body && /text\/event-stream/i.test(ct);

    if (!canStream) {
      const data = await res.json();
      const choice = data && data.choices && data.choices[0];
      const msg = (choice && choice.message) || {};
      let content = '';
      if (typeof msg.content === 'string') content = msg.content;
      else if (Array.isArray(msg.content)) content = msg.content.map((p) => (typeof p === 'string' ? p : (p && p.text) || '')).join('');
      if (!content) throw new Error('模型返回了空内容');
      if (opts.onDelta) opts.onDelta(content);
      return content;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let output = '';

    const handleChunk = (chunk) => {
      chunk.split('\n').forEach((line) => {
        const t = line.trim();
        if (!t || t.indexOf('data:') !== 0) return;
        const data = t.slice(5).trim();
        if (!data || data === '[DONE]') return;
        try {
          const json = JSON.parse(data);
          const choice = json.choices && json.choices[0];
          const delta = choice && choice.delta;
          const piece = delta && delta.content;
          if (piece) { output += piece; opts.onDelta(piece); }
        } catch (e) {}
      });
    };

    while (true) {
      const step = await reader.read();
      if (step.done) break;
      buffer += decoder.decode(step.value, { stream: true }).replace(/\r\n/g, '\n');
      let idx = buffer.indexOf('\n\n');
      while (idx !== -1) {
        handleChunk(buffer.slice(0, idx));
        buffer = buffer.slice(idx + 2);
        idx = buffer.indexOf('\n\n');
      }
    }
    if (buffer.trim()) handleChunk(buffer);
    if (!output.trim()) throw new Error('模型没有返回批改内容，请换个模型或稍后重试');
    return output;
  }

  async function listModels(opts) {
    const base = String(opts.baseUrl || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('请先填写接口地址');
    const apiKey = String(opts.apiKey || '').trim();
    if (!apiKey) throw new Error('请先填写 API Key');
    const url = /\/models$/i.test(base) ? base : base + '/models';
    let res;
    try {
      res = await fetch(url, { headers: { Authorization: 'Bearer ' + apiKey } });
    } catch (e) {
      throw new Error('无法访问模型列表：网络问题，或该服务商不允许浏览器跨域');
    }
    if (!res.ok) throw new Error(friendlyError(res.status, ''));
    const data = await res.json();
    const raw = Array.isArray(data) ? data : (data.data || data.models || []);
    const ids = raw.map((x) => (typeof x === 'string' ? x : (x && (x.id || x.name)) || '')).filter(Boolean);
    const uniq = Array.from(new Set(ids)).sort();
    if (!uniq.length) throw new Error('服务商没有返回可用模型，可以手动添加');
    return uniq;
  }

  /* ======================= 结果解析 ======================= */
  const SECTIONS = [
    { key: 'requirement', label: '题目要求与完成情况', icon: 'target' },
    { key: 'overall', label: '总体评价', icon: 'info' },
    { key: 'sentences', label: '逐句批改', icon: 'list' },
    { key: 'template', label: '模板个性化优化', icon: 'sparkle' },
    { key: 'mistakes', label: '最值得记住的错误', icon: 'alert' },
    { key: 'rewrite', label: '修改后的完整作文', icon: 'book' },
    { key: 'expressions', label: '最值得积累的表达', icon: 'zap' },
    { key: 'score', label: '评分', icon: 'chart' }
  ];

  /* 中文序号 → 阿拉伯数字 */
  const CN_NUM = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8 };

  /* 归一化：去标点、空格、markdown 记号，用于标题相似度比较 */
  function normTitle(t) {
    return String(t || '').replace(/[\s*#_`>\-—·:：,，.。;；、()（）\[\]【】]/g, '');
  }

  /* 标题是否像某一节的标题（防止把正文里的编号列表当成章节） */
  function titleLooksLike(num, title) {
    const meta = SECTIONS[num - 1];
    if (!meta) return false;
    const a = normTitle(title);
    const b = normTitle(meta.label);
    if (!a || !b) return false;
    if (a.indexOf(b) >= 0 || b.indexOf(a) >= 0) return true;
    const set = {};
    for (let i = 0; i < b.length; i++) set[b[i]] = 1;
    let hit = 0;
    for (let i = 0; i < a.length; i++) if (set[a[i]]) hit++;
    return hit / Math.min(a.length, b.length) >= 0.5;
  }

  /* 扫描所有「编号 + 标题」候选行 */
  function scanSections(text) {
    const out = [];
    const re = /(^|\n)[ \t]*(?:[>#*_\-]{0,6}[ \t]*)?(?:\*\*)?[ \t]*(?:([1-8])(?!\d)|([一二三四五六七八]))[ \t]*[．.、)）:：][ \t]*([^\n]{2,40})/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const num = m[2] ? Number(m[2]) : CN_NUM[m[3]];
      if (!num) continue;
      out.push({
        num: num,
        title: m[4].replace(/\*\*/g, '').trim(),
        start: m.index + (m[1] ? 1 : 0)
      });
    }
    return out;
  }

  /**
   * 从候选里挑出真正的章节：
   *   1) 编号必须严格递增（正文里的 1. 2. 3. 列表在「4．」之后就不会再被收进来）
   *   2) 同一编号只取第一次
   *   3) strict 模式下标题还要像这一节的标题，避免把「1．第一段可以补充例子」当成第 1 节
   */
  function pickSections(cands, strict) {
    const out = [];
    const used = {};
    let last = 0;
    cands.forEach((c) => {
      if (c.num <= last || used[c.num]) return;
      if (strict && !titleLooksLike(c.num, c.title)) return;
      used[c.num] = 1;
      last = c.num;
      out.push(c);
    });
    return out;
  }

  function parseResult(raw) {
    const text = String(raw || '');
    const cands = scanSections(text);
    /* 先严格匹配；严格模式认不出两节以上时退回宽松（只要编号递增就收） */
    let found = pickSections(cands, true);
    if (found.length < 2) found = pickSections(cands, false);
    if (!found.length) return [{ key: 'all', label: '批改结果', icon: 'sparkle', body: text }];

    const out = [];
    const seen = {};
    found.forEach((f, i) => {
      const end = i + 1 < found.length ? found[i + 1].start : text.length;
      const body = text.slice(f.start, end).replace(/^[^\n]*\n?/, '').trim();
      const meta = SECTIONS[f.num - 1] || { key: 'sec' + f.num, label: f.title, icon: 'list' };
      if (seen[meta.key]) return;          /* 同一节只保留一张卡 */
      seen[meta.key] = 1;
      out.push({ key: meta.key, label: meta.label, icon: meta.icon, body: body || '（空）' });
    });
    /* 模型只写了标题没写内容的分节不渲染成空卡片 */
    const nonEmpty = out.filter((s) => s.body && s.body !== '（空）');
    return nonEmpty.length ? nonEmpty : out;
  }

  /* ======================= 渲染 ======================= */
  const state = {
    status: 'idle',   // idle | running | done | error
    raw: '',
    error: '',
    sections: null,
    abort: null,
    viewing: null,    // 历史条目
    pickModel: ''     // 本次批改用哪个模型（空 = 服务商默认）
  };

  function render() {
    const d = essayStore();
    const p = activeProvider();
    const draft = draftStore();
    const hist = d.history.slice(0, 5);

    return '' +
      pageHead({
        title: '作文批改',
        icon: 'writing',
        actions:
          '<button class="icon-btn" data-act="essay-history" title="历史记录" aria-label="历史记录">' + icon('clock') + '</button>' +
          '<button class="icon-btn" data-act="essay-settings" title="设置" aria-label="设置">' + icon('settings') + '</button>',
        sub: escapeHtml(p ? p.name : '未配置') + ' · ' + escapeHtml(state.pickModel || (p && p.model) || '未选模型'),
        full: true
      }) +

      '<div class="stack">' +
        (state.viewing ? viewingHtml() : (state.status === 'done' || state.status === 'running' || state.status === 'error'
          ? resultHtml()
          : composeHtml(draft))) +
        (hist.length && state.status === 'idle' && !state.viewing
          ? '<section class="card card--pad">' +
              '<div class="card__head"><h2 class="card__title">' + icon('clock', 'ico--sm') + '最近批改</h2>' +
              '<button class="btn btn--sm btn--ghost" data-act="essay-history">全部</button></div>' +
              '<div class="list">' + hist.map(histRow).join('') + '</div>' +
            '</section>'
          : '') +
      '</div>';
  }

  function composeHtml(draft) {
    const d = essayStore();
    const p = activeProvider();
    const pool = selectedOf(p);
    const ready = p && p.apiKey && (pool.length || p.model);
    const hasDraft = draftHasContent(draft);
    const usedModel = state.pickModel || p.model || pool[0] || '';
    return '' +
      '<section class="card card--pad">' +
        '<div class="card__head">' +
          '<h2 class="card__title">' + icon('writing', 'ico--sm') + '提交作文</h2>' +
          '<div class="row-flex" style="gap:8px">' +
            (hasDraft ? '<button class="btn btn--sm" data-act="new-essay">' + icon('plus', 'ico--sm') + '新作文</button>' : '') +
            (ready ? '<span class="badge badge--ok">已就绪</span>' : '<span class="badge badge--warn">待配置</span>') +
          '</div>' +
        '</div>' +
        (!ready
          ? '<div class="hint-box mb-2">' + icon('alert', 'ico--sm') +
              '<span>还没有配置 API Key 或模型，先到「设置」里完成配置。</span></div>' +
            '<button class="btn btn--block btn--primary" data-act="essay-settings">' + icon('key', 'ico--sm') + '前往设置</button>'
          : '') +
        (pool.length
          ? '<div class="essay-model-row">' +
              '<span class="essay-model-row__label">' + icon('sparkle', 'ico--sm') + '批改模型</span>' +
              '<div class="essay-model-chips">' + pool.map((m) =>
                '<button class="chip' + (m === usedModel ? ' is-active' : '') + '" data-pick-model="' + escapeHtml(m) + '" type="button">' +
                  escapeHtml(m) + '</button>').join('') +
                '<button class="chip chip--ghost" data-act="essay-settings" type="button">管理</button>' +
              '</div>' +
            '</div>'
          : '') +
        '<label class="field mt-2"><span class="field__label">题目（可选）</span>' +
          '<textarea class="textarea" id="essayQuestion" rows="3" placeholder="粘贴作文题目，或写「2023 英语一 大作文」">' + escapeHtml(draft.question || '') + '</textarea>' +
        '</label>' +
        '<label class="field mt-2"><span class="field__label">作文正文</span>' +
          '<textarea class="textarea" id="essayBody" rows="10" placeholder="粘贴你的作文…">' + escapeHtml(draft.essay || '') + '</textarea>' +
        '</label>' +
        '<div class="row-flex mt-2" style="gap:8px">' +
          '<button class="btn btn--sm" data-act="pick-images">' + icon('image', 'ico--sm') + '添加作文图片</button>' +
          '<button class="btn btn--sm" data-act="pick-question-images">' + icon('image', 'ico--sm') + '添加题目图片</button>' +
          '<span class="grow"></span>' +
          '<span class="text-xs text-muted" id="essayCount">0 字</span>' +
        '</div>' +
        '<div id="imageStrip" class="wrap-flex mt-2"></div>' +
        '<button class="btn btn--block btn--primary btn--lg mt-3" data-act="submit"' + (ready ? '' : ' disabled') + '>' +
          icon('sparkle', 'ico--sm') + '开始批改</button>' +
      '</section>';
  }

  function resultHtml() {
    if (state.status === 'running') {
      return '<section class="card card--pad">' +
        '<div class="card__head">' +
          '<h2 class="card__title">' + icon('sparkle', 'ico--sm') + '正在批改</h2>' +
          '<button class="btn btn--sm btn--danger" data-act="abort">停止</button>' +
        '</div>' +
        '<div class="stream-box" id="streamBox">' + escapeHtml(state.raw || '正在连接模型…') + '</div>' +
      '</section>';
    }

    if (state.status === 'error') {
      return '<section class="card card--pad">' +
        '<div class="card__head"><h2 class="card__title">' + icon('alert', 'ico--sm') + '批改失败</h2></div>' +
        '<div class="hint-box hint-box--bad">' + icon('alert', 'ico--sm') + '<span>' + escapeHtml(state.error) + '</span></div>' +
        '<div class="row-flex mt-3" style="gap:10px">' +
          '<button class="btn btn--block" data-act="back-compose">返回修改</button>' +
          '<button class="btn btn--block btn--primary" data-act="retry">重试</button>' +
        '</div>' +
      '</section>';
    }

    const secs = state.sections || [];
    return scoreCardHtml(secs) +
      '<section class="card card--pad">' +
      '<div class="card__head">' +
        '<h2 class="card__title">' + icon('check', 'ico--sm') + '批改结果</h2>' +
        '<div class="row-flex" style="gap:6px">' +
          '<button class="btn btn--sm btn--ghost" data-act="copy-result">' + icon('copy', 'ico--sm') + '复制</button>' +
          '<button class="btn btn--sm btn--ghost" data-act="back-compose">新批改</button>' +
        '</div>' +
      '</div>' +
      resultSectionsHtml(secs) +
    '</section>';
  }

  /* ---------- 评分卡片：从「评分」段落提取档次与分数，顶部突出展示 ---------- */
  /**
   * 只从「评分」段里抠出数字，绝不把整句评价塞进圆环。
   * 例：「阅卷较严，可能在 8.5-9.5 之间，更可能落在 9 分」→ 8.5-9.5
   */
  function pickNumbers(raw) {
    const t = String(raw || '');
    /* 优先取区间：8.5-9.5 / 12~14 / 10 至 12 */
    const range = t.match(/(\d+(?:\.\d+)?)\s*(?:[-~—～至到]|--)\s*(\d+(?:\.\d+)?)/);
    if (range) return range[1] + '-' + range[2];
    const single = t.match(/\d+(?:\.\d+)?/);
    return single ? single[0] : '';
  }

  function extractScore(body) {
    const text = String(body || '');
    const line = (re) => {
      const m = text.match(re);
      return m ? m[1] : '';
    };

    /* 档次只保留短标签（如「第五档」），带数字的长句一律丢弃 */
    let band = (line(/预估档次[:：]\s*([^\n\r]+)/) || line(/档次[:：]\s*([^\n\r]+)/) || '').trim();
    if (band && (band.length > 8 || /\d/.test(band))) band = '';

    /* 分数：优先「预估分数」行，其次任意「N 分」表述，最后全文兜底 */
    const scoreRaw = line(/预估分数[:：]\s*([^\n\r]+)/) ||
                     line(/分数[:：]\s*([^\n\r]+)/) ||
                     line(/(\d+(?:\.\d+)?\s*(?:[-~—～至到]\s*\d+(?:\.\d+)?)?\s*分)/) ||
                     text;
    const score = pickNumbers(scoreRaw);
    return { band: band, score: score };
  }

  function scoreRing(scoreText) {
    const nums = (String(scoreText).match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (!nums.length) return null;
    const lo = Math.min.apply(null, nums);
    const hi = Math.max.apply(null, nums);
    /* 满分推断：区间上限 ≤10 视为 10 分制（小作文），否则 20 分制（大作文） */
    const max = hi <= 10 ? 10 : 20;
    const mid = (lo + hi) / 2;
    return { pct: Math.max(0, Math.min(100, (mid / max) * 100)), max: max };
  }

  function scoreCardHtml(secs) {
    const list = secs || [];
    const sec = list.find((s) => s.key === 'score');
    if (!sec) return '';
    const got = extractScore(sec.body);
    if (!got.band && !got.score) return '';

    const ring = scoreRing(got.score);
    const label = String(got.score || '').replace(/\s*分\s*$/, '').replace(/分$/, '').trim();
    const cls = 'score-card__center' + (label.length > 6 ? ' is-long' : (label.length > 3 ? ' is-range' : ''));
    return '<section class="card card--pad score-card">' +
      '<div class="score-card__ring">' +
        XZ.ringSvg(ring ? ring.pct : 0, 108, 10, { gradId: 'scoreRing' }) +
        '<div class="' + cls + '"><b class="num">' + escapeHtml(label || '—') + '</b></div>' +
      '</div>' +
      (got.band ? '<div class="score-card__band">' + escapeHtml(got.band) + '</div>' : '') +
    '</section>';
  }

  /* ======================= Markdown 渲染 =======================
     模型返回的是 Markdown（**粗体**、# 标题、- 列表、| 表格 | 等），
     以前只做了转义 + 换行，星号井号原文照显示，重点不突出。
     这里实现一个够用的轻量渲染器：先整体转义防 XSS，再排版。
     支持：标题 / 粗体 / 斜体 / 删除线 / 行内代码 / 代码块 / 有序无序列表（可嵌套）/
           引用 / 分隔线 / 链接（仅 http/https/mailto）/ 管道表格 / 【标签】高亮。 */
  const MD_TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/;

  function mdInline(raw) {
    let s = escapeHtml(raw == null ? '' : raw);
    const stash = [];
    const hold = (html) => { stash.push(html); return '\u0000' + (stash.length - 1) + '\u0000'; };
    /* 行内代码先保护，里面的星号下划线不再参与格式解析 */
    s = s.replace(/`([^`\n]+)`/g, (m, code) => hold('<code>' + code + '</code>'));
    /* 链接：只放行 http/https/mailto，避免 javascript: 注入 */
    s = s.replace(/\[([^\]\n]{1,120})\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
      (m, text, url) => hold('<a class="md-link" href="' + url + '" target="_blank" rel="noopener noreferrer">' + text + '</a>'));
    s = s.replace(/\*\*\*([^*\n]+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/___([^_\n]+?)___/g, '<strong><em>$1</em></strong>');
    s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^A-Za-z0-9_])__([^_\n]+?)__(?![A-Za-z0-9_])/g, '$1<strong>$2</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^A-Za-z0-9_])_([^_\n]+?)_(?![A-Za-z0-9_])/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~\n]+?)~~/g, '<del>$1</del>');
    /* 保留原有的【标签】高亮（如【原句】【修改与说明】） */
    s = s.replace(/【([^】\n]{1,20})】/g, '<b class="tag">【$1】</b>');
    s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => stash[Number(i)] || '');
    return s;
  }

  function mdSplitRow(line) {
    let s = String(line).trim();
    if (s.charAt(0) === '|') s = s.slice(1);
    if (s.charAt(s.length - 1) === '|') s = s.slice(0, -1);
    return s.split('|').map((c) => c.trim());
  }

  function mdList(lines, start) {
    const BULLET = /^(\s*)([-*+])[ \t]+(.*)$/;
    const NUM = /^(\s*)(\d{1,3})[.)][ \t]+(.*)$/;
    const first = BULLET.exec(lines[start]) || NUM.exec(lines[start]);
    const ordered = !BULLET.test(lines[start]) && !!NUM.exec(lines[start]);
    const baseIndent = first[1].length;
    const items = [];
    let i = start;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        const nx = j < lines.length ? (BULLET.exec(lines[j]) || NUM.exec(lines[j])) : null;
        if (nx && nx[1].length >= baseIndent) { i = j; continue; }
        break;
      }
      const anyList = BULLET.exec(line) || NUM.exec(line);
      if (anyList) {
        const ind = anyList[1].length;
        if (ind > baseIndent) {
          /* 嵌套列表：挂到上一个条目里 */
          if (!items.length) break;
          const sub = mdList(lines, i);
          items[items.length - 1].parts.push({ html: sub.html });
          i = sub.next;
          continue;
        }
        const mm = ordered ? NUM.exec(line) : BULLET.exec(line);
        if (!mm || ind < baseIndent) break;   /* 同级的另一种列表 → 结束本列表 */
        items.push({ parts: [{ text: mm[3] }] });
        i++;
        continue;
      }
      /* 列表项的续行（缩进文本或普通补充行） */
      if (items.length && !/^\s{0,3}(#{1,6}\s|>|```|~~~)/.test(line)) {
        items[items.length - 1].parts.push({ text: line.trim() });
        i++;
        continue;
      }
      break;
    }
    const tag = ordered ? 'ol' : 'ul';
    const html = '<' + tag + ' class="md-list">' + items.map((it) =>
      '<li>' + it.parts.map((p) => p.html || mdInline(p.text)).join('<br>') + '</li>').join('') + '</' + tag + '>';
    return { html: html, next: i };
  }

  function mdBlocks(lines) {
    const out = [];
    let i = 0;
    const headingRe = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
    const fenceRe = /^\s{0,3}(```+|~~~+)\s*([\w+#.-]*)\s*$/;
    const hrRe = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
    const quoteRe = /^\s{0,3}>\s?/;
    const ulRe = /^\s{0,3}[-*+]\s+(.*)$/;
    const olRe = /^\s{0,3}(\d{1,3})[.)]\s+(.*)$/;
    const blank = (l) => !l || !l.trim();
    const tableAt = (idx) => idx + 1 < lines.length && lines[idx].indexOf('|') >= 0 && MD_TABLE_SEP.test(lines[idx + 1]);
    const blockStart = (idx) => {
      const l = lines[idx];
      return headingRe.test(l) || fenceRe.test(l) || hrRe.test(l) || quoteRe.test(l) ||
        ulRe.test(l) || olRe.test(l) || tableAt(idx);
    };

    while (i < lines.length) {
      const line = lines[i];
      if (blank(line)) { i++; continue; }

      let m = fenceRe.exec(line);
      if (m) {
        const marker = m[1];
        const code = [];
        i++;
        const closeRe = new RegExp('^\\s{0,3}' + marker.charAt(0) + '{' + marker.length + ',}\\s*$');
        while (i < lines.length && !closeRe.test(lines[i])) { code.push(lines[i]); i++; }
        if (i < lines.length) i++;
        out.push('<pre class="md-pre"><code>' + escapeHtml(code.join('\n')) + '</code></pre>');
        continue;
      }

      m = headingRe.exec(line);
      if (m) {
        out.push('<h4 class="md-h md-h--' + m[1].length + '">' + mdInline(m[2]) + '</h4>');
        i++;
        continue;
      }

      if (hrRe.test(line)) { out.push('<hr class="md-hr">'); i++; continue; }

      if (tableAt(i)) {
        const head = mdSplitRow(lines[i]);
        const aligns = mdSplitRow(lines[i + 1]).map((c) => {
          const l = c.charAt(0) === ':';
          const r = c.charAt(c.length - 1) === ':';
          return l && r ? 'center' : (r ? 'right' : (l ? 'left' : ''));
        });
        i += 2;
        const rows = [];
        while (i < lines.length && !blank(lines[i]) && lines[i].indexOf('|') >= 0) { rows.push(mdSplitRow(lines[i])); i++; }
        const cell = (tag, text, idx) => '<' + tag + (aligns[idx] ? ' style="text-align:' + aligns[idx] + '"' : '') + '>' + mdInline(text || '') + '</' + tag + '>';
        let html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>' +
          head.map((h, c) => cell('th', h, c)).join('') + '</tr></thead><tbody>';
        rows.forEach((r) => { html += '<tr>' + head.map((_, c) => cell('td', r[c] || '', c)).join('') + '</tr>'; });
        html += '</tbody></table></div>';
        out.push(html);
        continue;
      }

      if (quoteRe.test(line)) {
        const q = [];
        while (i < lines.length && quoteRe.test(lines[i])) { q.push(lines[i].replace(quoteRe, '')); i++; }
        out.push('<blockquote class="md-quote">' + mdBlocks(q) + '</blockquote>');
        continue;
      }

      if (ulRe.test(line) || olRe.test(line)) {
        const res = mdList(lines, i);
        out.push(res.html);
        i = res.next;
        continue;
      }

      /* 普通段落：保留「一句一行」的换行 */
      const para = [];
      while (i < lines.length && !blank(lines[i])) {
        if (para.length && blockStart(i)) break;
        para.push(lines[i].trim());
        i++;
      }
      out.push('<p>' + para.map(mdInline).join('<br>') + '</p>');
    }
    return out.join('');
  }

  function renderMarkdown(raw) {
    const src = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n');
    if (!src.trim()) return '';
    return mdBlocks(src.split('\n'));
  }

  function formatBody(text) {
    return renderMarkdown(text);
  }

  /* 统一的结果分节渲染：带「全部展开 / 全部收起」 */
  function resultSectionsHtml(secs, opts) {
    const o = opts || {};
    const openFirst = o.openFirst === undefined ? 2 : o.openFirst;
    const head = '<div class="result-toolbar">' +
      '<span class="result-toolbar__count num">' + secs.length + ' 个部分</span>' +
      '<div class="row-flex" style="gap:6px">' +
        '<button class="btn btn--sm btn--ghost" data-act="expand-all-sec">全部展开</button>' +
        '<button class="btn btn--sm btn--ghost" data-act="collapse-all-sec">全部收起</button>' +
      '</div>' +
    '</div>';
    const body = '<div class="result-sections">' + secs.map((s, i) => '' +
      '<details class="result-sec"' + (i < openFirst ? ' open' : '') + '>' +
        '<summary class="result-sec__head">' +
          '<span class="result-sec__icon">' + icon(s.icon, 'ico--sm') + '</span>' +
          '<span class="result-sec__label">' + escapeHtml(s.label) + '</span>' +
          '<span class="result-sec__caret">' + icon('down', 'ico--sm') + '</span>' +
        '</summary>' +
        '<div class="result-sec__body">' + formatBody(s.body) + '</div>' +
      '</details>').join('') + '</div>';
    return head + body;
  }

  /* 处理「全部展开 / 全部收起」点击（root 为页面容器） */
  function handleSectionToggle(e, root) {
    const b = e.target.closest('[data-act="expand-all-sec"], [data-act="collapse-all-sec"]');
    if (!b) return false;
    const open = b.dataset.act === 'expand-all-sec';
    const host = (root || document);
    host.querySelectorAll('.result-sec').forEach((d) => { d.open = open; });
    return true;
  }

  function histRow(h) {
    return '<button class="row row--btn" data-hist="' + h.id + '">' +
      '<span class="row__main">' +
        '<span class="row__title">' + escapeHtml(h.title || '未命名作文') + '</span>' +
        '<span class="row__sub">' + XZ.fmtDateTime(h.at) + ' · ' + escapeHtml(h.model || '') + '</span>' +
      '</span>' +
      '<span class="row__side">' + icon('right', 'ico--sm') + '</span>' +
    '</button>';
  }

  function mediaImgHtml(srcs, label) {
    return '<div class="essay-src__imgs">' + srcs.map((src, i) =>
      '<img class="essay-src__img" src="' + escapeHtml(src) + '" alt="' + escapeHtml(label) + ' ' + (i + 1) + '" loading="lazy">').join('') + '</div>';
  }

  function sourceBlockHtml(label, iconName, text, refs, opts) {
    const o = opts || {};
    const textStr = String(text || '').trim();
    const srcs = [];
    (refs || []).forEach((r) => { const s = mediaSrc(r); if (s) srcs.push(s); });
    const missing = (refs || []).length - srcs.length;
    let html = '<div class="essay-src__block">' +
      '<div class="essay-src__label">' + icon(iconName, 'ico--sm') + '<span>' + label + '</span></div>';
    if (textStr) html += '<div class="essay-src__text">' + escapeHtml(textStr).replace(/\n/g, '<br>') + '</div>';
    if (srcs.length) html += mediaImgHtml(srcs, o.alt || label);
    if (!textStr && !srcs.length) {
      html += '<div class="essay-src__empty">' + escapeHtml(o.emptyText || '未填写') + '</div>';
    } else if (missing > 0) {
      html += '<div class="essay-src__empty">另有 ' + missing + ' 张图片不在本机（图片只保存在原设备）</div>';
    }
    html += '</div>';
    return html;
  }

  /* 历史详情顶部：把这条批改对应的题目、作文原文（以及上传过的图片）一起展示 */
  function essaySourceHtml(v) {
    const qRefs = [].concat(
      Array.isArray(v.questionImageIds) ? v.questionImageIds : [],
      Array.isArray(v.questionImages) ? v.questionImages : []
    );
    const eRefs = [].concat(
      Array.isArray(v.imageIds) ? v.imageIds : [],
      Array.isArray(v.images) ? v.images : []
    );
    return '<div class="essay-src">' +
      sourceBlockHtml('题目', 'target', v.question, qRefs, {
        alt: '题目图片',
        emptyText: qRefs.length ? '题目图片不在本机（图片只保存在原设备）' : '未填写题目'
      }) +
      sourceBlockHtml('作文原文', 'writing', v.essay, eRefs, {
        alt: '作文图片',
        emptyText: eRefs.length ? '作文图片不在本机（图片只保存在原设备）' : '这条记录没有保存作文原文（可能是早期版本留下的记录）'
      }) +
    '</div>';
  }

  let viewingSeq = 0;
  /* 打开一条历史：先把它的图片从 IndexedDB 读进缓存，再整页重绘 */
  async function openHistoryRecord(h, app) {
    if (!h) return;
    const seq = ++viewingSeq;
    await ensureMediaReady();
    const ids = [].concat(
      Array.isArray(h.imageIds) ? h.imageIds : [],
      Array.isArray(h.questionImageIds) ? h.questionImageIds : [],
      Array.isArray(h.images) ? h.images : [],
      Array.isArray(h.questionImages) ? h.questionImages : []
    );
    await Promise.all(ids.map((id) => (String(id).indexOf('data:') === 0 ? null : Media.get(id))));
    if (seq !== viewingSeq) return;
    state.viewing = h;
    state.status = 'idle';
    const target = app || global.App;
    if (target && typeof target.refresh === 'function') target.refresh();
  }

  function viewingHtml() {
    const v = state.viewing;
    const secs = parseResult(v.result);
    return '<section class="card card--pad">' +
        '<div class="card__head">' +
          '<h2 class="card__title">' + icon('book', 'ico--sm') + escapeHtml(v.title || '历史批改') + '</h2>' +
          '<button class="btn btn--sm btn--ghost" data-act="close-viewing">返回</button>' +
        '</div>' +
        '<div class="text-sm text-muted mb-2">' + XZ.fmtDateTime(v.at) + ' · ' + escapeHtml(v.model || '') + '</div>' +
        essaySourceHtml(v) +
      '</section>' +
      scoreCardHtml(secs) +
      '<section class="card card--pad">' +
        '<div class="card__head">' +
          '<h2 class="card__title">' + icon('check', 'ico--sm') + '批改结果</h2>' +
          '<button class="btn btn--sm btn--ghost" data-act="close-viewing">返回</button>' +
        '</div>' +
        resultSectionsHtml(secs) +
      '</section>';
  }

  /* ======================= 提交 ======================= */
  async function submit(app) {
    const d = essayStore();
    const p = activeProvider();
    if (!p || !p.apiKey) { Toast.show('请先在设置里配置 API Key', 'bad'); return; }
    const model = state.pickModel || p.model || selectedOf(p)[0] || '';
    if (!model) { Toast.show('请先选择模型', 'bad'); return; }

    await ensureMediaReady();
    const essay = String(($('#essayBody') || {}).value || '').trim();
    const question = String(($('#essayQuestion') || {}).value || '').trim();
    const draft = draftStore();
    const imageRefs = draftRefs(draft, 'essay');
    const questionRefs = draftRefs(draft, 'question');
    const resolved = await Promise.all([resolveRefs(imageRefs), resolveRefs(questionRefs)]);
    const images = resolved[0];
    const questionImages = resolved[1];

    if (!essay && !images.length) {
      Toast.show(imageRefs.length ? '作文图片读取失败，请重新添加图片，或直接填写作文文字' : '请先填写作文或上传作文图片', 'bad');
      return;
    }

    saveDraft({ question: question, essay: essay });

    state.status = 'running';
    state.raw = '';
    state.error = '';
    state.sections = null;
    state.abort = new AbortController();
    app.refresh();

    const messages = buildMessages({
      prompt: d.prompt, essay: essay, question: question,
      images: images, questionImages: questionImages
    });

    const box = () => $('#streamBox');
    const paint = () => {
      const b = box();
      if (b) { b.textContent = state.raw; b.scrollTop = b.scrollHeight; }
    };

    try {
      const text = await chatCompletion({
        baseUrl: p.baseUrl, apiKey: p.apiKey, model: model,
        messages: messages,
        temperature: 0.6,
        signal: state.abort.signal,
        onDelta: (piece) => { state.raw += piece; paint(); }
      });

      state.sections = parseResult(text);
      state.status = 'done';
      addHistory({
        title: (question || essay || '图片作文').slice(0, 40).replace(/\n/g, ' '),
        model: model,
        result: text,
        question: question,
        essay: essay,
        imageIds: imageRefs.slice(),
        questionImageIds: questionRefs.slice()
      });
      app.refresh();
      Toast.show('批改完成', 'ok');
    } catch (err) {
      if (err && err.name === 'AbortError') {
        state.status = 'idle';
        app.refresh();
        Toast.show('已停止批改');
        return;
      }
      state.status = 'error';
      state.error = (err && err.message) || String(err);
      app.refresh();
    } finally {
      state.abort = null;
    }
  }

  function addHistory(rec) {
    const d = essayStore();
    d.history.unshift(Object.assign({ id: XZ.uid(), at: Date.now() }, rec));
    let trimmed = false;
    if (d.history.length > 60) { d.history.length = 60; trimmed = true; }
    saveEssayStore(d);
    if (trimmed) pruneMedia();
  }

  /* ======================= 设置面板 ======================= */
  /** 渲染「已选模型」标签：点标签设为默认，点 × 移除 */
  function paintCfgModels(panel, prov) {
    const box = $('#cfgModels', panel);
    if (!box || !prov) return;
    const list = selectedOf(prov);
    const def = prov.model || list[0] || '';
    if (!list.length) {
      box.innerHTML = '<span class="model-chosen__empty">还没有添加模型</span>';
      return;
    }
    box.innerHTML = list.map((m) =>
      '<span class="model-tag' + (m === def ? ' is-default' : '') + '" data-set-def="' + escapeHtml(m) + '">' +
        '<span class="model-tag__name">' + escapeHtml(m) + '</span>' +
        (m === def ? '<span class="model-tag__flag">默认</span>' : '') +
        '<button class="model-tag__x" data-rm-model="' + escapeHtml(m) + '" type="button" aria-label="移除">×</button>' +
      '</span>').join('');
  }

  function addModelsTo(prov, names) {
    const list = selectedOf(prov);
    names.forEach((n) => {
      const v = String(n || '').trim();
      if (v && list.indexOf(v) < 0) list.push(v);
    });
    prov.selected = list;
    if (!prov.model || list.indexOf(prov.model) < 0) prov.model = list[0] || '';
  }

  function settingsSheet(app) {
    const d = essayStore();
    const p = activeProvider();
    const rows = d.providers.map((x) =>
      '<div class="prov-row' + (x.id === d.activeId ? ' is-active' : '') + '">' +
        '<button class="prov-row__pick" data-prov="' + x.id + '" aria-label="选用">' +
          '<span class="prov-row__dot"></span>' +
          '<span class="prov-row__main">' +
            '<span class="prov-row__name">' + escapeHtml(x.name) + '</span>' +
            '<span class="prov-row__url">' + escapeHtml(x.baseUrl) + '</span>' +
          '</span>' +
        '</button>' +
        (x.apiKey ? '<span class="badge badge--ok">已配置</span>' : '<span class="badge badge--muted">未配置</span>') +
        (x.builtin
          ? '<button class="icon-btn icon-btn--plain prov-row__act" data-reset-prov="' + x.id + '" title="恢复默认地址" aria-label="恢复默认">' + icon('refresh', 'ico--sm') + '</button>'
          : '') +
        '<button class="icon-btn icon-btn--plain prov-row__act" data-del-prov="' + x.id + '" title="删除" aria-label="删除">' + icon('trash', 'ico--sm') + '</button>' +
      '</div>').join('');

    XZ.Sheet.open(
      '<h3 class="sheet__title">作文批改设置</h3>' +
      '<div class="row-flex row-flex--between">' +
        '<div class="sheet__label" style="margin:0">服务商（可自定义）</div>' +
        '<button class="btn btn--sm btn--primary" data-act="add-prov">' + icon('plus', 'ico--sm') + '新增</button>' +
      '</div>' +
      (rows ? '' : '<div class="empty" style="padding:18px 10px"><div class="empty__title">还没有服务商</div><div class="empty__text">点「新增」添加一个，或从下方恢复内置服务商</div></div>') +
      '<div class="stack stack--sm mt-2">' + rows + '</div>' +
      '<div class="row-flex mt-2" style="gap:8px">' +
        '<button class="btn btn--sm btn--block" data-act="restore-builtins">' + icon('refresh', 'ico--sm') + '恢复内置服务商</button>' +
      '</div>' +
      '<div class="divider"></div>' +
      (d.providers.length
        ? '<div class="sheet__label">当前服务商配置' + (p && p.name ? '：' + escapeHtml(p.name) : '') + '</div>' +
          '<label class="field"><span class="field__label">接口地址</span>' +
            '<input class="input" id="cfgBase" type="url" value="' + escapeHtml(p.baseUrl) + '"></label>' +
          '<label class="field mt-2"><span class="field__label">API Key</span>' +
            '<input class="input" id="cfgKey" type="password" value="' + escapeHtml(p.apiKey) + '" placeholder="sk-…" autocomplete="off"></label>' +
          '<label class="field mt-2"><span class="field__label">模型（可多选，点选设为默认）</span>' +
            '<div class="model-chosen" id="cfgModels"></div>' +
            '<div class="model-add-row mt-2">' +
              '<input class="input" id="cfgModelAdd" placeholder="输入模型名后回车添加，如 deepseek-chat" autocomplete="off">' +
              '<button class="btn btn--sm" data-act="add-model" type="button">' + icon('plus', 'ico--sm') + '添加</button>' +
            '</div>' +
          '</label>' +
          '<div class="row-flex mt-2" style="gap:8px">' +
            '<button class="btn btn--sm btn--block" data-act="fetch-models">' + icon('refresh', 'ico--sm') + '获取模型</button>' +
            '<button class="btn btn--sm btn--block" data-act="test-api">' + icon('zap', 'ico--sm') + '测试连接</button>' +
          '</div>' +
          '<p class="field__hint mt-2">可以勾多个模型，批改时在作文页随时切换；第一个为默认模型。点「获取模型」会弹出可搜索的列表，勾选后批量加入。</p>'
        : '') +
      '<div class="divider"></div>' +
      '<label class="field"><span class="field__label">批改提示词（可自定义）</span>' +
        '<textarea class="textarea" id="cfgPrompt" rows="5">' + escapeHtml(d.prompt) + '</textarea></label>' +
      '<div class="row-flex mt-2" style="gap:8px">' +
        '<button class="btn btn--sm btn--block" data-act="reset-prompt">恢复默认提示词</button>' +
      '</div>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="cancel">取消</button>' +
        '<button class="btn btn--block btn--primary" data-act="save">保存配置</button>' +
      '</div>',
      {
        onMount(panel) {
          /* 初始渲染模型标签 + 回车快速添加 */
          const curProv = d.providers.find((x) => x.id === d.activeId);
          paintCfgModels(panel, curProv);
          const addInput = $('#cfgModelAdd', panel);
          if (addInput) {
            addInput.addEventListener('keydown', (e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              const v = String(addInput.value || '').trim();
              if (!v) return;
              const cur = d.providers.find((x) => x.id === d.activeId);
              if (!cur) return;
              addModelsTo(cur, [v]);
              saveEssayStore(d);
              addInput.value = '';
              paintCfgModels(panel, cur);
              Toast.show('已加入模型：' + v, 'ok');
            });
          }

          panel.addEventListener('click', async (e) => {
            /* 删除服务商 */
            const delBtn = e.target.closest('[data-del-prov]');
            if (delBtn) {
              const id = delBtn.dataset.delProv;
              const yes = await XZ.confirmDialog({
                title: '删除服务商',
                text: '将删除该服务商的名称、地址、API Key 与模型配置，不可恢复。',
                okText: '删除', danger: true
              });
              if (!yes) return;
              const store = essayStore();
              store.providers = store.providers.filter((x) => x.id !== id);
              try { XZ.Cloud.markDeleted('provider', id); } catch (e) {}
              /* 允许删空：删光后显示「未选择服务商」，不再自动补回内置项 */
              if (store.providers.length && !store.providers.some((x) => x.id === store.activeId)) {
                store.activeId = store.providers[0].id;
              }
              saveEssayStore(store);
              XZ.Sheet.close();
              settingsSheet(app);
              Toast.show('已删除服务商');
              return;
            }

            /* 恢复内置服务商默认地址 */
            const resetBtn = e.target.closest('[data-reset-prov]');
            if (resetBtn) {
              const id = resetBtn.dataset.resetProv;
              const def = BUILTIN_PROVIDERS.find((x) => x.id === id);
              const store = essayStore();
              const cur = store.providers.find((x) => x.id === id);
              if (def && cur) {
                cur.name = def.name;
                cur.baseUrl = def.baseUrl;
                saveEssayStore(store);
                XZ.Sheet.close();
                settingsSheet(app);
                Toast.show('已恢复默认地址', 'ok');
              }
              return;
            }

            /* 新增自定义服务商 */
            const addBtn = e.target.closest('[data-act="add-prov"]');
            if (addBtn) {
              commitProvider(panel, d);
              saveEssayStore(d);
              XZ.Sheet.close();
              addProviderSheet(app);
              return;
            }

            const provBtn = e.target.closest('[data-prov]');
            if (provBtn) {
              /* 先保存当前输入再切换 */
              commitProvider(panel, d);
              d.activeId = provBtn.dataset.prov;
              saveEssayStore(d);
              XZ.Sheet.close();
              settingsSheet(app);
              return;
            }

            /* 模型标签：点设为默认 / 点 × 移除 */
            const setDef = e.target.closest('[data-set-def]');
            if (setDef) {
              const cur = d.providers.find((x) => x.id === d.activeId);
              if (cur) {
                cur.model = setDef.dataset.setDef;
                saveEssayStore(d);
                paintCfgModels(panel, cur);
              }
              return;
            }
            const rmModel = e.target.closest('[data-rm-model]');
            if (rmModel) {
              const cur = d.providers.find((x) => x.id === d.activeId);
              if (cur) {
                const m = rmModel.dataset.rmModel;
                cur.selected = selectedOf(cur).filter((x) => x !== m);
                if (cur.model === m) cur.model = cur.selected[0] || '';
                saveEssayStore(d);
                paintCfgModels(panel, cur);
              }
              return;
            }

            const modelChip = e.target.closest('[data-model]');
            if (modelChip) {
              const cur = d.providers.find((x) => x.id === d.activeId);
              if (cur) {
                addModelsTo(cur, [modelChip.dataset.model]);
                saveEssayStore(d);
                paintCfgModels(panel, cur);
              }
              return;
            }

            const act = e.target.closest('[data-act]');
            if (!act) return;
            const a = act.dataset.act;

            if (a === 'cancel') { XZ.Sheet.close(); return; }

            if (a === 'restore-builtins') {
              const store = essayStore();
              const have = new Set(store.providers.map((x) => x.id));
              freshBuiltins().forEach((p) => { if (!have.has(p.id)) store.providers.push(p); });
              if (!store.activeId || !store.providers.some((x) => x.id === store.activeId)) {
                store.activeId = store.providers[0].id;
              }
              saveEssayStore(store);
              XZ.Sheet.close();
              settingsSheet(app);
              Toast.show('已恢复内置服务商', 'ok');
              return;
            }

            if (a === 'save') {
              commitProvider(panel, d);
              const promptEl = $('#cfgPrompt', panel);
              d.prompt = String((promptEl && promptEl.value) || '').trim() || DEFAULT_PROMPT;
              saveEssayStore(d);
              XZ.Sheet.close();
              Toast.show('配置已保存', 'ok');
              app.refresh();
              return;
            }

            if (a === 'add-model') {
              const inp = $('#cfgModelAdd', panel);
              const v = String((inp && inp.value) || '').trim();
              if (!v) { Toast.show('请输入模型名', 'bad'); return; }
              const cur = d.providers.find((x) => x.id === d.activeId);
              if (!cur) return;
              addModelsTo(cur, [v]);
              saveEssayStore(d);
              if (inp) inp.value = '';
              paintCfgModels(panel, cur);
              Toast.show('已加入模型：' + v, 'ok');
              return;
            }

            if (a === 'reset-prompt') {
              $('#cfgPrompt', panel).value = DEFAULT_PROMPT;
              Toast.show('已恢复默认提示词');
              return;
            }

            if (a === 'fetch-models') {
              const baseUrl = $('#cfgBase', panel).value;
              const apiKey = $('#cfgKey', panel).value;
              act.disabled = true;
              act.innerHTML = icon('refresh', 'ico--sm') + '获取中…';
              try {
                const models = await listModels({ baseUrl: baseUrl, apiKey: apiKey });
                act.disabled = false;
                act.innerHTML = icon('refresh', 'ico--sm') + '获取模型';
                /* 弹出可搜索的模型列表，适合几百个模型的中转站 */
                modelPickerSheet(models, app, (picked) => {
                  /* 加入可选模型池，写回存储 */
                  const store = essayStore();
                  const cur = store.providers.find((x) => x.id === store.activeId);
                  if (cur) {
                    addModelsTo(cur, [picked]);
                    saveEssayStore(store);
                    paintCfgModels(panel, cur);
                  }
                  Toast.show('已加入模型：' + picked, 'ok');
                });
                Toast.show('获取到 ' + models.length + ' 个模型', 'ok');
              } catch (err) {
                act.disabled = false;
                act.innerHTML = icon('refresh', 'ico--sm') + '获取模型';
                Toast.show(err.message || '获取失败', 'bad');
              }
              return;
            }

            if (a === 'test-api') {
              const baseUrl = $('#cfgBase', panel).value;
              const apiKey = $('#cfgKey', panel).value;
              const curP = d.providers.find((x) => x.id === d.activeId);
              const model = (curP && (curP.model || selectedOf(curP)[0])) || '';
              if (!model) { Toast.show('请先添加至少一个模型', 'bad'); return; }
              act.disabled = true;
              act.innerHTML = icon('zap', 'ico--sm') + '测试中…';
              const t0 = Date.now();
              try {
                await chatCompletion({
                  baseUrl: baseUrl, apiKey: apiKey, model: model,
                  messages: [{ role: 'user', content: '只回复两个字：可用' }]
                });
                Toast.show('连接正常 · ' + (Date.now() - t0) + 'ms', 'ok');
              } catch (err) {
                Toast.show(err.message || '连接失败', 'bad');
              } finally {
                act.disabled = false;
                act.innerHTML = icon('zap', 'ico--sm') + '测试连接';
              }
              return;
            }
          });
        }
      }
    );
  }

  function commitProvider(panel, d) {
    const p = d.providers.find((x) => x.id === d.activeId);
    if (!p) return;
    const base = $('#cfgBase', panel);
    const key = $('#cfgKey', panel);
    if (base) p.baseUrl = String(base.value || '').trim();
    if (key) p.apiKey = String(key.value || '').trim();
    /* 模型池由标签维护，这里只保证默认模型有效 */
    const list = selectedOf(p);
    if (!p.model || list.indexOf(p.model) < 0) p.model = list[0] || '';
    p.selected = list;
  }

  function freshBuiltins() {
    return BUILTIN_PROVIDERS.map((p) => ({
      id: p.id, name: p.name, baseUrl: p.baseUrl, apiKey: '', models: [], model: '', selected: [], builtin: true
    }));
  }

  /* ======================= 新增自定义服务商 ======================= */
  function addProviderSheet(app) {
    XZ.Sheet.open(
      '<h3 class="sheet__title">新增服务商</h3>' +
      '<p class="sheet__text">任何兼容 OpenAI Chat Completions 协议的服务都可以接入。</p>' +
      '<label class="field"><span class="field__label">名称</span>' +
        '<input class="input" id="npName" placeholder="如 我的中转站" autocomplete="off"></label>' +
      '<label class="field mt-2"><span class="field__label">接口地址（Base URL）</span>' +
        '<input class="input" id="npBase" type="url" placeholder="https://example.com/v1" autocomplete="off"></label>' +
      '<div class="hint-box mt-2">' + icon('info', 'ico--sm') +
        '<span>填到 <code>/v1</code> 即可，会自动拼接 <code>/chat/completions</code>；也可直接填完整地址。</span>' +
      '</div>' +
      '<label class="field mt-2"><span class="field__label">API Key（可稍后填）</span>' +
        '<input class="input" id="npKey" type="password" placeholder="sk-…" autocomplete="off"></label>' +
      '<label class="field mt-2"><span class="field__label">模型（可稍后选）</span>' +
        '<input class="input" id="npModel" placeholder="如 gpt-4o-mini" autocomplete="off"></label>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="np-cancel">取消</button>' +
        '<button class="btn btn--block btn--primary" data-act="np-save">添加</button>' +
      '</div>',
      {
        onMount(panel) {
          panel.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.dataset.act === 'np-cancel') {
              XZ.Sheet.close();
              settingsSheet(app);
              return;
            }
            if (b.dataset.act === 'np-save') {
              const name = String($('#npName', panel).value || '').trim();
              const base = String($('#npBase', panel).value || '').trim();
              const key = String($('#npKey', panel).value || '').trim();
              const model = String($('#npModel', panel).value || '').trim();
              if (!name) { Toast.show('请填写名称', 'bad'); return; }
              if (!base) { Toast.show('请填写接口地址', 'bad'); return; }
              if (!/^https?:\/\//i.test(base)) { Toast.show('接口地址需要以 http:// 或 https:// 开头', 'bad'); return; }

              const store = essayStore();
              const id = 'custom-' + XZ.uid();
              store.providers.push({
                id: id, name: name, baseUrl: base, apiKey: key,
                models: [], model: model, selected: model ? [model] : [], builtin: false
              });
              store.activeId = id;
              saveEssayStore(store);
              XZ.Sheet.close();
              settingsSheet(app);
              Toast.show('已添加「' + name + '」', 'ok');
            }
          });
        }
      }
    );
  }

  /* ======================= 历史面板 ======================= */
  function historySheet(app) {
    const d = essayStore();
    if (!d.history.length) {
      XZ.Sheet.open('<h3 class="sheet__title">批改历史</h3><div class="empty"><div class="empty__icon">' +
        icon('clock', 'ico--lg') + '</div><div class="empty__title">还没有批改记录</div></div>');
      return;
    }
    XZ.Sheet.open(
      '<h3 class="sheet__title">批改历史</h3>' +
      '<div class="list">' + d.history.map((h) =>
        '<div class="row">' +
          '<button class="row__main row--btn-plain" data-open="' + h.id + '">' +
            '<span class="row__title">' + escapeHtml(h.title || '未命名') + '</span>' +
            '<span class="row__sub">' + XZ.fmtDateTime(h.at) + ' · ' + escapeHtml(h.model || '') + '</span>' +
          '</button>' +
          '<span class="row__side">' +
            '<button class="icon-btn icon-btn--plain" data-rename="' + h.id + '" aria-label="重命名">' +
              icon('writing', 'ico--sm') + '</button>' +
            '<button class="icon-btn icon-btn--plain" data-del="' + h.id + '" aria-label="删除">' +
              icon('trash', 'ico--sm') + '</button>' +
          '</span>' +
        '</div>').join('') + '</div>',
      {
        onMount(panel) {
          panel.addEventListener('click', (e) => {
            const open = e.target.closest('[data-open]');
            if (open) {
              const h = essayStore().history.find((x) => x.id === open.dataset.open);
              if (h) {
                XZ.Sheet.close();
                openHistoryRecord(h, app);
              }
              return;
            }
            const rn = e.target.closest('[data-rename]');
            if (rn) { renameSheet(app, rn.dataset.rename); return; }

            const del = e.target.closest('[data-del]');
            if (del) {
              const d2 = essayStore();
              const delId = del.dataset.del;
              d2.history = d2.history.filter((x) => x.id !== delId);
              try { XZ.Cloud.markDeleted('essay', delId); } catch (e) {}
              saveEssayStore(d2);
              if (state.viewing && state.viewing.id === delId) { state.viewing = null; app.refresh(); }
              pruneMedia();
              XZ.Sheet.close();
              historySheet(app);
              Toast.show('已删除');
            }
          });
        }
      }
    );
  }

  /* 重命名一条批改记录 */
  function renameSheet(app, id) {
    const h = essayStore().history.find((x) => x.id === id);
    if (!h) return;
    XZ.Sheet.open(
      '<h3 class="sheet__title">重命名记录</h3>' +
      '<p class="sheet__text">给这条批改起一个好找的名字。</p>' +
      '<label class="field"><span class="field__label">名称</span>' +
        '<input class="input" id="rnInput" value="' + escapeHtml(h.title || '') + '" placeholder="如 2024 真题小作文 · 建议信" maxlength="60"></label>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="rn-cancel">取消</button>' +
        '<button class="btn btn--block btn--primary" data-act="rn-save">保存</button>' +
      '</div>',
      {
        onMount(panel) {
          const input = $('#rnInput', panel);
          if (input) { input.focus(); input.select(); }
          const doSave = () => {
            const val = String(($('#rnInput', panel) || {}).value || '').trim();
            const d = essayStore();
            const rec = d.history.find((x) => x.id === id);
            if (rec) {
              rec.title = val || '未命名';
              saveEssayStore(d);
              if (state.viewing && state.viewing.id === id) state.viewing = rec;
            }
            XZ.Sheet.close();
            historySheet(app);
            Toast.show('已重命名', 'ok');
          };
          panel.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.dataset.act === 'rn-cancel') { XZ.Sheet.close(); historySheet(app); return; }
            if (b.dataset.act === 'rn-save') { doSave(); }
          });
          panel.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); doSave(); }
          });
        }
      }
    );
  }

  /* ======================= 模型选择（可搜索） ======================= */
  function modelPickerSheet(models, app, onPick) {
    const cur = (activeProvider() || {}).model || '';
    /* 自然排序：xxx-2 排在 xxx-10 前面 */
    const collator = (typeof Intl !== 'undefined' && Intl.Collator)
      ? new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
      : null;
    models = models.slice().sort(collator ? (a, b) => collator.compare(a, b) : undefined);
    const total = models.length;

    function listHtml(q) {
      const s = String(q || '').trim().toLowerCase();
      const filtered = s ? models.filter((m) => m.toLowerCase().indexOf(s) >= 0) : models;
      if (!filtered.length) {
        return '<div class="empty" style="padding:32px 12px"><div class="empty__title">没有匹配的模型</div>' +
          '<div class="empty__text">换个关键词试试</div></div>';
      }
      return '<div class="model-list">' + filtered.map((m) =>
        '<button class="model-item' + (m === cur ? ' is-active' : '') + '" data-pick="' + escapeHtml(m) + '">' +
          '<span class="model-item__name">' + escapeHtml(m) + '</span>' +
          '<span class="model-item__mark">' + (m === cur ? icon('check', 'ico--sm') : '') + '</span>' +
        '</button>').join('') + '</div>';
    }

    XZ.Sheet.open(
      '<h3 class="sheet__title">选择模型</h3>' +
      '<p class="sheet__text">共 ' + total + ' 个可用模型，可搜索。</p>' +
      '<div class="search" id="modelSearch">' +
        icon('search') +
        '<input class="input" type="search" placeholder="搜索模型名称…" autocomplete="off">' +
        '<button class="search__clear" data-act="mp-clear" aria-label="清除">' + icon('close', 'ico--sm') + '</button>' +
      '</div>' +
      '<div class="model-list-wrap mt-2" id="modelListWrap">' + listHtml('') + '</div>' +
      '<div class="row-flex mt-3">' +
        '<button class="btn btn--block" data-act="mp-close">关闭</button>' +
      '</div>',
      {
        onMount(panel) {
          const search = $('#modelSearch', panel);
          const input = search && search.querySelector('input');
          const wrap = $('#modelListWrap', panel);
          const sync = () => { if (search) search.classList.toggle('has-value', !!(input && input.value)); };
          if (input) {
            input.addEventListener('input', XZ.debounce(() => {
              wrap.innerHTML = listHtml(input.value);
              sync();
            }, 120));
          }
          sync();

          panel.addEventListener('click', (e) => {
            if (e.target.closest('[data-act="mp-clear"]')) {
              if (input) { input.value = ''; wrap.innerHTML = listHtml(''); sync(); input.focus(); }
              return;
            }
            if (e.target.closest('[data-act="mp-close"]')) { XZ.Sheet.close(); return; }

            const pick = e.target.closest('[data-pick]');
            if (pick) {
              const m = pick.dataset.pick;
              onPick(m);
              XZ.Sheet.close();
            }
          });
        }
      }
    );
  }

  /* ======================= 图片处理 ======================= */
  function pickImages(kind, app) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.style.display = 'none';
    const cleanup = () => { if (input.parentNode) input.parentNode.removeChild(input); };
    input.addEventListener('change', async () => {
      const files = Array.from(input.files || []);
      if (!files.length) { cleanup(); return; }
      try {
        await ensureMediaReady();
        const draft = draftStore();
        const refs = draftRefs(draft, kind).slice();
        const room = 6 - refs.length;
        if (room <= 0) { Toast.show('每类图片最多 6 张，可先删除不用的再添加', 'bad'); return; }
        const accepted = [];
        files.forEach((file) => {
          if (file.size > 6 * 1024 * 1024) { Toast.show(file.name + ' 超过 6MB，已跳过', 'bad'); return; }
          accepted.push(file);
        });
        const take = accepted.slice(0, room);
        if (accepted.length > room) Toast.show('最多 6 张图片，只添加了前 ' + room + ' 张');
        let added = 0;
        for (let i = 0; i < take.length; i++) {
          try {
            const dataUrl = await readFileAsDataURL(take[i]);
            const id = 'img-' + XZ.uid();
            await Media.put(dataUrl, id);
            refs.push(id);
            added++;
          } catch (e) {
            Toast.show((take[i].name || '图片') + ' 读取失败，已跳过', 'bad');
          }
        }
        if (added) {
          setDraftRefs(kind, refs);
          await paintImages(app);
          if (!Media.supported()) Toast.show('当前环境无法长期保存图片，刷新页面后需要重新添加', 'bad');
          else Toast.show('已添加 ' + added + ' 张图片', 'ok');
        }
      } catch (e) {
        Toast.show('图片添加失败：' + ((e && e.message) || e), 'bad');
      } finally {
        setTimeout(cleanup, 800);
      }
    });
    document.body.appendChild(input);
    input.click();
  }

  async function paintImages(app) {
    const strip = $('#imageStrip');
    if (!strip) return;
    await ensureMediaReady();
    const draft = draftStore();
    const eRefs = draftRefs(draft, 'essay');
    const qRefs = draftRefs(draft, 'question');
    const data = await Promise.all([Promise.all(eRefs.map(resolveRef)), Promise.all(qRefs.map(resolveRef))]);
    const imgs = data[0].map((src, i) => src
      ? '<div class="thumb"><img src="' + escapeHtml(src) + '" alt=""><button class="thumb__del" data-del-img="' + i + '" aria-label="删除">' +
          icon('close', 'ico--sm') + '</button></div>'
      : '').join('');
    const qimgs = data[1].map((src, i) => src
      ? '<div class="thumb thumb--q"><img src="' + escapeHtml(src) + '" alt=""><span class="thumb__tag">题</span>' +
          '<button class="thumb__del" data-del-qimg="' + i + '" aria-label="删除">' + icon('close', 'ico--sm') + '</button></div>'
      : '').join('');
    strip.innerHTML = qimgs + imgs;
  }

  /* ======================= 挂载 ======================= */
  function mount(root, app) {
    paintImages(app);

    const body = $('#essayBody', root);
    const count = $('#essayCount', root);
    if (body && count) {
      const sync = () => {
        const n = body.value.replace(/\s/g, '').length;
        count.textContent = n + ' 字';
      };
      sync();
      body.addEventListener('input', XZ.debounce(sync, 200));
    }

    root.addEventListener('click', (e) => {
      /* 结果分节：全部展开 / 全部收起 */
      if (handleSectionToggle(e, root)) return;

      const histBtn = e.target.closest('[data-hist]');
      if (histBtn) {
        const h = essayStore().history.find((x) => x.id === histBtn.dataset.hist);
        if (h) openHistoryRecord(h, app);
        return;
      }

      /* 切换本次批改用的模型 */
      const modelPick = e.target.closest('[data-pick-model]');
      if (modelPick) {
        state.pickModel = modelPick.dataset.pickModel;
        app.refresh();
        return;
      }

      const delImg = e.target.closest('[data-del-img]');
      if (delImg) {
        const refs = draftRefs(draftStore(), 'essay');
        refs.splice(Number(delImg.dataset.delImg), 1);
        setDraftRefs('essay', refs);
        paintImages(app);
        pruneMedia();
        return;
      }
      const delQ = e.target.closest('[data-del-qimg]');
      if (delQ) {
        const refs = draftRefs(draftStore(), 'question');
        refs.splice(Number(delQ.dataset.delQimg), 1);
        setDraftRefs('question', refs);
        paintImages(app);
        pruneMedia();
        return;
      }

      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.dataset.act;

      if (name === 'essay-settings') { settingsSheet(app); return; }
      if (name === 'essay-history') { historySheet(app); return; }
      if (name === 'pick-images') { pickImages('essay', app); return; }
      if (name === 'pick-question-images') { pickImages('question', app); return; }
      if (name === 'submit') { submit(app); return; }

      if (name === 'new-essay') {
        /* 保留当前内容为一条草稿记录，再清空文本框开始新作文 */
        const cur = draftStore();
        const curE = draftRefs(cur, 'essay');
        const curQ = draftRefs(cur, 'question');
        const has = draftHasContent(cur);
        if (has) {
          const d2 = essayStore();
          d2.drafts = Array.isArray(d2.drafts) ? d2.drafts : [];
          d2.drafts.unshift({
            id: XZ.uid(), at: Date.now(),
            title: (cur.question || cur.essay || '图片作文').slice(0, 40).replace(/\n/g, ' '),
            question: cur.question || '', essay: cur.essay || '',
            imageIds: curE.slice(), questionImageIds: curQ.slice()
          });
          if (d2.drafts.length > 30) d2.drafts.length = 30;
          saveEssayStore(d2);
        }
        Store.set(KEYS.draft, { question: '', essay: '', imageIds: [], questionImageIds: [] });
        state.status = 'idle';
        state.sections = null;
        state.raw = '';
        state.viewing = null;
        pruneMedia();
        app.refresh();
        Toast.show('已保存为草稿，可以写新作文了', 'ok');
        return;
      }

      if (name === 'abort') {
        if (state.abort) state.abort.abort();
        return;
      }

      if (name === 'retry') { submit(app); return; }

      if (name === 'back-compose') {
        state.status = 'idle';
        state.sections = null;
        state.raw = '';
        state.viewing = null;
        app.refresh();
        return;
      }

      if (name === 'close-viewing') {
        state.viewing = null;
        app.refresh();
        return;
      }

      if (name === 'copy-result') {
        const text = state.raw || '';
        if (!text) return;
        const done = () => Toast.show('已复制批改结果', 'ok');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
        } else fallbackCopy(text, done);
        return;
      }
    });
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { Toast.show('复制失败', 'bad'); }
    document.body.removeChild(ta);
  }

  global.Writing = {
    render, mount,
    essayStore, saveEssayStore, activeProvider, draftStore, saveDraft,
    parseResult, renderMarkdown, settingsSheet, historySheet, openHistoryRecord,
    Media, draftRefs, migrateLegacyMedia, ensureMediaReady,
    state
  };
})(window);
