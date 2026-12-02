/* ==========================================================================
   西综研习台 · 核心库
   DOM 工具 / 图标 / 存储 / Toast / Sheet / 路由 / 云同步 / 导入导出
   ========================================================================== */
(function (global) {
  'use strict';

  /* ======================= DOM ======================= */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function el(tag, attrs, html) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'html') node.innerHTML = v;
        else if (k === 'text') node.textContent = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : v);
      }
    }
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

  const escapeHtml = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* ======================= 图标 ======================= */
  const ICONS = {
    today:   '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M18.9 5.1l-1.7 1.7M6.8 17.2l-1.7 1.7"/>',
    board:   '<rect x="3.2" y="3.6" width="17.6" height="16.8" rx="3.4"/><path d="M7.6 8.6l1.5 1.5 2.6-2.8M7.6 15.4l1.5 1.5 2.6-2.8M14.8 9.4h3.4M14.8 16.2h3.4"/>',
    wheel:   '<circle cx="12" cy="12" r="9"/><path d="M12 3v9l6.4 6.4M12 12L5.6 18.4"/>',
    reader:  '<path d="M4 5.2A2.2 2.2 0 0 1 6.2 3H19v16.4H6.2A2.2 2.2 0 0 0 4 21.6z"/><path d="M4 19.4A2.2 2.2 0 0 1 6.2 17.2H19"/><path d="M8 7.4h7"/>',
    writing: '<path d="M16.4 3.6a2.2 2.2 0 0 1 3.1 3.1L8.2 18l-4.1 1 1-4.1z"/><path d="M14.6 5.4l3.9 3.9"/>',
    settings:'<circle cx="12" cy="12" r="3.1"/><path d="M19.3 14.4a1.6 1.6 0 0 0 .33 1.77l.06.06a1.94 1.94 0 1 1-2.75 2.75l-.06-.06a1.6 1.6 0 0 0-1.77-.33 1.6 1.6 0 0 0-.97 1.47V20a1.94 1.94 0 0 1-3.88 0v-.1a1.6 1.6 0 0 0-1.05-1.47 1.6 1.6 0 0 0-1.77.33l-.06.06a1.94 1.94 0 1 1-2.75-2.75l.06-.06a1.6 1.6 0 0 0 .33-1.77 1.6 1.6 0 0 0-1.47-.97H4a1.94 1.94 0 0 1 0-3.88h.1a1.6 1.6 0 0 0 1.47-1.05 1.6 1.6 0 0 0-.33-1.77l-.06-.06a1.94 1.94 0 1 1 2.75-2.75l.06.06a1.6 1.6 0 0 0 1.77.33H9.9a1.6 1.6 0 0 0 .97-1.47V4a1.94 1.94 0 0 1 3.88 0v.1a1.6 1.6 0 0 0 .97 1.47 1.6 1.6 0 0 0 1.77-.33l.06-.06a1.94 1.94 0 1 1 2.75 2.75l-.06.06a1.6 1.6 0 0 0-.33 1.77v.06a1.6 1.6 0 0 0 1.47.97H20a1.94 1.94 0 0 1 0 3.88h-.1a1.6 1.6 0 0 0-1.47.97z"/>',
    search:  '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
    close:   '<path d="M18 6L6 18M6 6l12 12"/>',
    right:   '<path d="M9 5l7 7-7 7"/>',
    left:    '<path d="M15 5l-7 7 7 7"/>',
    down:    '<path d="M5 9l7 7 7-7"/>',
    up:      '<path d="M19 15l-7-7-7 7"/>',
    check:   '<path d="M4.5 12.5l5 5L20 6.5"/>',
    plus:    '<path d="M12 5v14M5 12h14"/>',
    minus:   '<path d="M5 12h14"/>',
    trash:   '<path d="M4 7h16M9.5 7V4.6h5V7M6.5 7l.9 13.1a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7"/>',
    download:'<path d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4.5 20.5h15"/>',
    upload:  '<path d="M12 20.5v-11M7.5 13.5L12 9l4.5 4.5M4.5 3.5h15"/>',
    cloud:   '<path d="M17.6 18.5H7.2a4.4 4.4 0 0 1-.6-8.76 6 6 0 0 1 11.55-1.4 3.9 3.9 0 0 1-.55 10.16z"/>',
    clock:   '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>',
    play:    '<path d="M7.5 4.8l11.7 7.2-11.7 7.2z"/>',
    pause:   '<path d="M8.5 5v14M15.5 5v14"/>',
    refresh: '<path d="M20.4 12a8.4 8.4 0 1 1-2.6-6.1"/><path d="M20.6 4.2v5.4h-5.4"/>',
    chart:   '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    share:   '<path d="M12 3.5v11M8 7l4-3.5L16 7"/><path d="M4.5 14v5.4a1.6 1.6 0 0 0 1.6 1.6h11.8a1.6 1.6 0 0 0 1.6-1.6V14"/>',
    image:   '<rect x="3.2" y="4.6" width="17.6" height="14.8" rx="3"/><circle cx="8.8" cy="10" r="1.7"/><path d="M4 17l4.8-4.4 3.4 3 2.9-2.6 4.9 4.4"/>',
    key:     '<circle cx="7.6" cy="15.4" r="3.7"/><path d="M10.2 12.8L20 3M16.4 6.6l2.6 2.6"/>',
    alert:   '<path d="M12 4.2l8.6 15H3.4z"/><path d="M12 10v4.2M12 17.2h.01"/>',
    info:    '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.4M12 7.6h.01"/>',
    copy:    '<rect x="8.4" y="8.4" width="12" height="12" rx="2.6"/><path d="M15.6 5.4H6a2.6 2.6 0 0 0-2.6 2.6v9.6"/>',
    external:'<path d="M18 13.4v5.2a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5.2"/><path d="M14.6 3.4h6v6"/><path d="M20.6 3.4L11 13"/>',
    flame:   '<path d="M12 21.4c3.6 0 6.2-2.5 6.2-5.9 0-4.2-4.3-6-4.9-11.5-2.2 1.6-3.5 3.7-3.5 5.6 0 1.6.9 2.6.9 3.4 0 .9-.7 1.6-1.6 1.6-1 0-1.7-.8-1.7-1.9-1 1.2-1.6 2.7-1.6 4.3 0 3.4 2.6 5.9 6.2 5.9z"/>',
    book:    '<path d="M4 5.2A2.2 2.2 0 0 1 6.2 3H19v16.4H6.2A2.2 2.2 0 0 0 4 21.6z"/>',
    target:  '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1"/>',
    sparkle: '<path d="M12 3.4l1.9 4.9 4.9 1.9-4.9 1.9L12 17l-1.9-4.9L5.2 10.2l4.9-1.9z"/><path d="M18.6 16.2l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z"/>',
    filter:  '<path d="M3.6 5.4h16.8l-6.6 7.7v5.9l-3.6 2.1v-8z"/>',
    link:    '<path d="M10 13.6a4.2 4.2 0 0 0 5.9 0l2.6-2.6a4.2 4.2 0 0 0-5.9-5.9l-1.3 1.3"/><path d="M14 10.4a4.2 4.2 0 0 0-5.9 0l-2.6 2.6a4.2 4.2 0 0 0 5.9 5.9l1.3-1.3"/>',
    grid:    '<rect x="3.6" y="3.6" width="7" height="7" rx="2"/><rect x="13.4" y="3.6" width="7" height="7" rx="2"/><rect x="3.6" y="13.4" width="7" height="7" rx="2"/><rect x="13.4" y="13.4" width="7" height="7" rx="2"/>',
    list:    '<path d="M8.4 6.4h12M8.4 12h12M8.4 17.6h12"/><circle cx="4.2" cy="6.4" r="1.1"/><circle cx="4.2" cy="12" r="1.1"/><circle cx="4.2" cy="17.6" r="1.1"/>',
    zap:     '<path d="M13.4 2.6L4.6 13.4h6.6l-.6 8 8.8-10.8h-6.6z"/>',
    home:    '<path d="M4 10.6L12 3.8l8 6.8"/><path d="M6.2 9.6v9.8a1.4 1.4 0 0 0 1.4 1.4h8.8a1.4 1.4 0 0 0 1.4-1.4V9.6"/>',
    palette: '<path d="M12 3.2a8.8 8.8 0 0 0 0 17.6c1.3 0 2.1-.9 2.1-2 0-.6-.2-1-.5-1.4-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h1.7a4.6 4.6 0 0 0 4.6-4.6C21.4 5.9 17.2 3.2 12 3.2z"/><circle cx="8" cy="10" r="1.15" fill="currentColor" stroke="none"/><circle cx="12" cy="7.4" r="1.15" fill="currentColor" stroke="none"/><circle cx="16.1" cy="9.4" r="1.15" fill="currentColor" stroke="none"/>',
    shape:   '<rect x="3.4" y="3.4" width="8.2" height="8.2" rx="2.6"/><circle cx="17" cy="17" r="4.4"/><path d="M17 3.4l4.2 7.4h-8.4z"/>',
    sun:     '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"/>',
    moon:    '<path d="M20.2 14.4A8.6 8.6 0 0 1 9.6 3.8a8.8 8.8 0 1 0 10.6 10.6z"/>',
    bookmark:'<path d="M6.4 3.6h11.2a1 1 0 0 1 1 1v16.2l-6.6-4.4-6.6 4.4V4.6a1 1 0 0 1 1-1z"/>',
    trophy:  '<path d="M8 4.4h8v4.2a4 4 0 0 1-8 0z"/><path d="M8 5.6H5.4a2.6 2.6 0 0 0 2.6 2.6M16 5.6h2.6a2.6 2.6 0 0 1-2.6 2.6"/><path d="M12 12.6v3.6M9 20h6M10 16.2h4l.6 3.8H9.4z"/>',
    layers:  '<path d="M12 3.4l8.4 4.4-8.4 4.4L3.6 7.8z"/><path d="M4.6 12.2L12 16l7.4-3.8M4.6 16.4L12 20.2l7.4-3.8"/>',
    edit:    '<path d="M12 20h8"/><path d="M16.2 3.8a2.1 2.1 0 0 1 3 3L7.6 18.4l-4 1 1-4z"/>',
    arrowUp: '<path d="M12 19.4V5M6 11l6-6 6 6"/>',
    mnemonic:'<rect x="3.2" y="7.6" width="12.4" height="13.2" rx="2.6"/><path d="M6.6 4.4h11.4a2.4 2.4 0 0 1 2.4 2.4v10.8"/><path d="M6.4 12.4h6.2M6.4 16.2h4"/>'
  };

  /* 实心图标（用于 Tab 选中态，iOS 风格） */
  const ICONS_FILLED = {
    today:   '<circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>' +
             '<path d="M12 2.6v2.3M12 19.1v2.3M2.6 12h2.3M19.1 12h2.3M5.35 5.35l1.63 1.63M16.9 16.9l1.63 1.63M18.65 5.35L17.02 6.98M7.1 16.9l-1.63 1.63" stroke-width="2.1"/>',
    board:   '<rect x="3.1" y="3.5" width="17.8" height="17" rx="3.8" fill="currentColor" stroke="none"/>' +
             '<path d="M7.3 8.5l1.5 1.5 2.6-2.9M7.3 15.2l1.5 1.5 2.6-2.9" stroke="#fff" stroke-width="1.9"/>' +
             '<path d="M14.4 9.3h3.7M14.4 16h3.7" stroke="#fff" stroke-width="1.9"/>',
    wheel:   '<circle cx="12" cy="12" r="8.9" fill="currentColor" stroke="none"/>' +
             '<path d="M12 3.1v8.9l6.2 6.2M12 12L5.8 18.2" stroke="#fff" stroke-width="1.7"/>' +
             '<circle cx="12" cy="12" r="1.6" fill="#fff" stroke="none"/>',
    mnemonic:'<rect x="3.2" y="7.6" width="12.4" height="13.2" rx="2.6" fill="currentColor" stroke="none"/>' +
             '<path d="M6.6 4.4h11.4a2.4 2.4 0 0 1 2.4 2.4v10.8" stroke="currentColor" stroke-width="1.9" fill="none"/>' +
             '<path d="M6.4 12.4h6.2M6.4 16.2h4" stroke="#fff" stroke-width="1.9"/>',
    reader:  '<path d="M4 5.2A2.2 2.2 0 0 1 6.2 3H19v16.4H6.2A2.2 2.2 0 0 0 4 21.6z" fill="currentColor" stroke="none"/>' +
             '<path d="M8 7.4h7.2M8 11.4h5.4" stroke="#fff" stroke-width="1.9"/>',
    writing: '<path d="M16.2 3.2a2.6 2.6 0 0 1 3.7 3.7L8.6 18.2l-4.4 1.1 1.1-4.4z" fill="currentColor" stroke="none"/>' +
             '<path d="M14.5 4.9l3.6 3.6" stroke="#fff" stroke-width="1.7"/>',
    settings:'<path d="M10.6 2.6h2.8a1.2 1.2 0 0 1 1.18.97l.3 1.5 1.5.87 1.44-.53a1.2 1.2 0 0 1 1.42.53l1.4 2.42a1.2 1.2 0 0 1-.26 1.48l-1.15 1.02v1.73l1.15 1.02a1.2 1.2 0 0 1 .26 1.48l-1.4 2.42a1.2 1.2 0 0 1-1.42.53l-1.44-.53-1.5.87-.3 1.5a1.2 1.2 0 0 1-1.18.97h-2.8a1.2 1.2 0 0 1-1.18-.97l-.3-1.5-1.5-.87-1.44.53a1.2 1.2 0 0 1-1.42-.53l-1.4-2.42a1.2 1.2 0 0 1 .26-1.48l1.15-1.02v-1.73L4.02 8.8a1.2 1.2 0 0 1-.26-1.48l1.4-2.42a1.2 1.2 0 0 1 1.42-.53l1.44.53 1.5-.87.3-1.5a1.2 1.2 0 0 1 1.18-.97z" fill="currentColor" stroke="none"/>' +
             '<circle cx="12" cy="12" r="3.05" fill="#fff" stroke="none"/>'
  };

  function icon(name, cls, filled) {
    const body = (filled && ICONS_FILLED[name]) || ICONS[name] || ICONS.info;
    return '<svg class="ico' + (cls ? ' ' + cls : '') + (filled && ICONS_FILLED[name] ? ' ico--filled' : '') +
      '" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  }

  /* ======================= 存储 ======================= */
  const KEYS = {
    done: 'xz.done.v1',
    wheel: 'xz.wheel.v1',
    mnemonic: 'xz.mnemonic.v1',
    settings: 'xz.settings.v1',
    essay: 'xz.essay.v1',
    draft: 'xz.draft.v1',
    autobak: 'xz.autobak.v1'
  };

  const Store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw == null) return fallback;
        const v = JSON.parse(raw);
        return v == null ? fallback : v;
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        if (e && (e.name === 'QuotaExceededError' || e.code === 22)) {
          Toast.show('本地存储空间不足，请清理历史记录后重试', 'bad');
        }
        return false;
      }
    },
    remove(key) { try { localStorage.removeItem(key); } catch (e) {} },

    /* ---------- 统一单文件备份（一个文件装全部数据） ---------- */
    BUNDLE_FORMAT: 'xizong-studio-bundle',
    BUNDLE_VERSION: 3,

    dump() {
      const essay = Store.get(KEYS.essay, {});
      /* 备份时不包含 API Key 明文，需用户显式勾选 */
      return {
        format: Store.BUNDLE_FORMAT,
        version: Store.BUNDLE_VERSION,
        app: 'xizong-studio',
        exportedAt: new Date().toISOString(),
        data: {
          done: Store.get(KEYS.done, {}),
          mnemonic: Store.get(KEYS.mnemonic, { favs: [], mastered: {}, days: {} }),
          settings: Store.get(KEYS.settings, {}),
          essay: essay,
          draft: Store.get(KEYS.draft, {})
        }
      };
    },

    /* 导出时可选是否带 API Key */
    dumpWithKeys(includeKeys) {
      const b = Store.dump();
      const e = b.data.essay;
      if (e && Array.isArray(e.providers)) {
        if (!includeKeys) {
          e.providers = e.providers.map((p) => Object.assign({}, p, { apiKey: '' }));
        }
      }
      if (b.data.settings && b.data.settings.cloud && !includeKeys) {
        b.data.settings.cloud = Object.assign({}, b.data.settings.cloud, { anonKey: '' });
      }
      return b;
    },

    /* 兼容旧格式（v1 扁平结构）与新格式（v2 data 包裹） */
    normalize(data) {
      if (!data || typeof data !== 'object') throw new Error('文件格式不正确');
      if (data.format === Store.BUNDLE_FORMAT || data.format === 'xizong-studio-bundle') {
        const d = data.data || {};
        return {
          version: data.version || 2,
          done: d.done || {},
          mnemonic: d.mnemonic || { favs: [], mastered: {}, days: {} },
          settings: d.settings || {},
          essay: d.essay || { history: [] },
          draft: d.draft || {}
        };
      }
      /* v1 扁平 */
      if (data.app === 'xizong-studio' || data.done || data.mnemonic || data.wheel) {
        return {
          version: 1,
          done: data.done || {},
          mnemonic: data.mnemonic || { favs: [], mastered: {}, days: {} },
          settings: data.settings || {},
          essay: data.essay || { history: [] },
          draft: data.draft || {}
        };
      }
      throw new Error('不是本应用导出的数据文件');
    },

    /* 合并或覆盖导入 */
    load(raw, merge) {
      const data = Store.normalize(raw);

      if (merge) {
        const done = Store.get(KEYS.done, {});
        Object.assign(done, data.done || {});
        Store.set(KEYS.done, done);

        /* 口诀：收藏并集 / 已掌握并集 / 每日次数取大 / 操作时间取大 */
        const mn = Store.get(KEYS.mnemonic, { favs: [], mastered: {}, days: {}, ts: {} });
        const inMn = data.mnemonic || {};
        const favSet = new Set(mn.favs || []);
        (inMn.favs || []).forEach((id) => { if (!favSet.has(id)) { mn.favs.push(id); favSet.add(id); } });
        mn.mastered = mn.mastered || {};
        Object.keys(inMn.mastered || {}).forEach((id) => {
          const t = Number(inMn.mastered[id]) || 0;
          if (!mn.mastered[id] || (t && mn.mastered[id] > t)) mn.mastered[id] = t;
        });
        mn.days = mn.days || {};
        Object.keys(inMn.days || {}).forEach((d) => {
          const v = Number(inMn.days[d]) || 0;
          if (v > (Number(mn.days[d]) || 0)) mn.days[d] = v;
        });
        mn.ts = mn.ts || {};
        Object.keys(inMn.ts || {}).forEach((id) => {
          const a = mn.ts[id] || {};
          const b = inMn.ts[id] || {};
          mn.ts[id] = {
            f: Math.max(Number(a.f) || 0, Number(b.f) || 0),
            m: Math.max(Number(a.m) || 0, Number(b.m) || 0)
          };
        });
        Store.set(KEYS.mnemonic, mn);

        const essay = Store.get(KEYS.essay, {});
        essay.history = essay.history || [];
        const seenE = new Set(essay.history.map((x) => x.id));
        ((data.essay && data.essay.history) || []).forEach((x) => {
          if (!seenE.has(x.id)) essay.history.push(x);
        });
        /* 合并服务商：按 id 去重，保留本地已有配置优先 */
        if (data.essay && Array.isArray(data.essay.providers)) {
          const cur = essay.providers || [];
          const ids = new Set(cur.map((p) => p.id));
          data.essay.providers.forEach((p) => { if (!ids.has(p.id)) cur.push(p); });
          essay.providers = cur;
        }
        Store.set(KEYS.essay, essay);

        if (data.settings) {
          Store.set(KEYS.settings, deepMerge(Settings.all(), data.settings));
        }
      } else {
        Store.set(KEYS.done, data.done || {});
        Store.set(KEYS.mnemonic, data.mnemonic || { favs: [], mastered: {}, days: {} });
        Store.set(KEYS.essay, data.essay || { history: [] });
        Store.set(KEYS.draft, data.draft || {});
        if (data.settings) {
          Store.set(KEYS.settings, deepMerge(Settings.all(), data.settings));
        }
      }
      return true;
    },

    clearAll() {
      Object.keys(KEYS).forEach((k) => Store.remove(KEYS[k]));
    }
  };

  /* ======================= 设置 ======================= */
  const DEFAULT_LINKS = [
    { name: 'ttsx 每日计划', desc: '今日计划与打卡', url: 'https://toashore.cn/public/apps/calendar/online/index.html?qq_aio_chat_type=2', icon: 'today' },
    { name: 'ttsx 口诀 / 题库', desc: '口诀速记与刷题', url: 'https://rray1228.github.io/neike-306-tiku/?view=mnemonics', icon: 'zap' },
    { name: '西综讲义在线版', desc: '306-mini-book 原站', url: 'https://lulu3103.github.io/306-mini-book/', icon: 'reader' },
    { name: '作文批改在线版', desc: 'composition-correct 原站', url: 'https://lulu3103.github.io/composition-correct/', icon: 'writing' }
  ];

  /* 内置云同步端点：只在这一处出现，界面里完全不展示、也不允许改
     （publishable key 本就是给客户端用的，但不在 UI 暴露，避免用户填错或误改） */
  const CLOUD_DEFAULT = {
    url: 'https://shivvpaaxryxfuzmpevv.supabase.co',
    anonKey: 'sb_publishable_9LJP3eqhUJHIYODHD7oMpA_SbgO_0Ys'
  };

  /* 内置更新源：随网页版一起放在 GitHub Pages 的 updates/ 目录下，
     目录里放 manifest.json + 安装包，界面不展示、不允许改。
     manifest.json 的 url 可写相对文件名（如 "xizong-studio-5.2.0.apk"），
     会自动按这里的目录补全，所以每次发版只需替换两个文件。
     第二个是历史备份源（Supabase 公开桶），主源取不到时自动回退。 */
  const UPDATE_DEFAULT = {
    base: 'https://lulu3103.github.io/xizong-studio/updates/',
    mirror: 'https://shivvpaaxryxfuzmpevv.supabase.co/storage/v1/object/public/updates/'
  };

  const DEFAULT_SETTINGS = {
    pdfBase: 'https://lulu3103.github.io/306-mini-book/',
    cloud: {
      enabled: true,          /* 默认开启，只需填同步码即可用 */
      auto: true,             /* 启动时自动拉取云端最新进度 */
      code: ''
    },
    board: { hideDone: false, lastSet: 'xizong', lastSubject: 'physiology', lastLecture: 'xizong' },
    essay: { activeProviderId: 'deepseek' },
    ui: { lastRoute: 'today', wide: 'auto' },
    links: DEFAULT_LINKS,
    theme: 'ocean',
    /* 自动备份：每次启动覆盖上一次，只保留一份 */
    backup: { auto: false },
    /* 外部链接（讲义 PDF / 第三方入口）的打开方式 */
    browser: { mode: 'auto', pkg: '', label: '' }
  };

  function deepMerge(base, patch) {
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!patch || typeof patch !== 'object') return out;
    Object.keys(patch).forEach((k) => {
      const bv = out[k];
      const pv = patch[k];
      if (bv && pv && typeof bv === 'object' && !Array.isArray(bv) && typeof pv === 'object' && !Array.isArray(pv)) {
        out[k] = deepMerge(bv, pv);
      } else if (pv !== undefined) {
        out[k] = pv;
      }
    });
    return out;
  }

  const Settings = {
    all() { return deepMerge(DEFAULT_SETTINGS, Store.get(KEYS.settings, {})); },
    get(path, fallback) {
      const parts = String(path).split('.');
      let cur = Settings.all();
      for (let i = 0; i < parts.length; i++) {
        if (cur == null || typeof cur !== 'object') return fallback;
        cur = cur[parts[i]];
      }
      return cur === undefined ? fallback : cur;
    },
    patch(patch) {
      const next = deepMerge(Settings.all(), patch);
      Store.set(KEYS.settings, next);
      return next;
    }
  };

  /* ======================= Toast ======================= */
  let toastTimer = null;
  const Toast = {
    show(msg, kind) {
      const node = $('#toast');
      if (!node) return;
      node.textContent = msg;
      node.className = 'toast is-show' + (kind ? ' toast--' + kind : '');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { node.className = 'toast'; }, 2400);
    }
  };

  /* ======================= Sheet 弹层 ======================= */
  let sheetPrevFocus = null;
  const Sheet = {
    open(html, opts) {
      const wrap = $('#sheet');
      if (!wrap) return;
      let panel = $('.sheet__panel', wrap);
      if (!panel) return;
      /* 每次打开都用全新节点替换面板：
         旧节点上绑定的 click 监听器随节点一起丢弃，
         避免多次开关后监听器累积导致一次点击被多次处理。 */
      const fresh = panel.cloneNode(false);
      fresh.innerHTML = html;
      panel.parentNode.replaceChild(fresh, panel);
      panel = fresh;

      sheetPrevFocus = document.activeElement;
      wrap.hidden = false;
      document.body.style.overflow = 'hidden';
      if (opts && opts.onMount) opts.onMount(panel);
      const focusable = panel.querySelector('input, textarea, select, button');
      if (focusable) setTimeout(() => { try { focusable.focus({ preventScroll: true }); } catch (e) {} }, 60);
      const esc = (e) => { if (e.key === 'Escape') { Sheet.close(); } };
      wrap._esc = esc;
      document.addEventListener('keydown', esc);
    },
    close() {
      const wrap = $('#sheet');
      if (!wrap) return;
      wrap.hidden = true;
      const panel = $('.sheet__panel', wrap);
      if (panel) panel.innerHTML = '';
      document.body.style.overflow = '';
      if (wrap._esc) { document.removeEventListener('keydown', wrap._esc); wrap._esc = null; }
      if (sheetPrevFocus && sheetPrevFocus.focus) {
        try { sheetPrevFocus.focus({ preventScroll: true }); } catch (e) {}
      }
    },
    isOpen() { const w = $('#sheet'); return w && !w.hidden; }
  };

  /* 通用确认框 */
  function confirmDialog(opts) {
    return new Promise((resolve) => {
      const o = opts || {};
      Sheet.open(
        '<h3 class="sheet__title">' + escapeHtml(o.title || '确认操作') + '</h3>' +
        '<p class="sheet__text">' + escapeHtml(o.text || '') + '</p>' +
        '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="no">' + escapeHtml(o.cancelText || '取消') + '</button>' +
        '<button class="btn btn--block ' + (o.danger ? 'btn--danger' : 'btn--primary') + '" data-act="yes">' +
        escapeHtml(o.okText || '确定') + '</button></div>',
        {
          onMount(panel) {
            panel.addEventListener('click', (e) => {
              const b = e.target.closest('[data-act]');
              if (!b) return;
              Sheet.close();
              resolve(b.dataset.act === 'yes');
            });
          }
        }
      );
    });
  }

  /* ======================= 格式化 ======================= */
  const pad2 = (n) => (n < 10 ? '0' : '') + n;

  function fmtMinutes(min) {
    const v = Math.max(0, Math.round(Number(min) || 0));
    if (v < 60) return v + 'min';
    const h = Math.floor(v / 60);
    const r = v % 60;
    return r === 0 ? h + 'h' : h + 'h ' + r + 'min';
  }

  function dateKey(d) {
    const v = d || new Date();
    return v.getFullYear() + '-' + pad2(v.getMonth() + 1) + '-' + pad2(v.getDate());
  }

  function fmtDateLabel(key) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(key || ''));
    if (!m) return key || '';
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const today = dateKey();
    const yest = dateKey(new Date(Date.now() - 86400000));
    if (key === today) return '今天';
    if (key === yest) return '昨天';
    const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + wd;
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '--:--';
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function fmtDateTime(ts) {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + fmtTime(ts);
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function debounce(fn, wait) {
    let t = null;
    return function () {
      const args = arguments;
      const self = this;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(self, args), wait || 180);
    };
  }

  /* 环形进度 SVG */
  function ringSvg(percent, size, stroke, opts) {
    const s = size || 96;
    const w = stroke || 9;
    const r = (s - w) / 2;
    const c = 2 * Math.PI * r;
    const p = Math.max(0, Math.min(1, (percent || 0) / 100));
    const off = c * (1 - p);
    const o = opts || {};
    const grad = o.gradId || 'ringGrad';
    return '<svg class="ring" width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '">' +
      '<defs><linearGradient id="' + grad + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="var(--b-400)"/><stop offset="100%" stop-color="var(--b-600)"/>' +
      '</linearGradient></defs>' +
      '<circle class="ring__track" cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" stroke-width="' + w + '"/>' +
      '<circle class="ring__fill" cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" stroke-width="' + w + '" ' +
      'stroke="url(#' + grad + ')" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '"/></svg>';
  }

  /* ======================= 平台判断 ======================= */
  /* 安卓 APK 环境：把内容交给原生层写入系统「下载」目录 */
  function androidBridge() {
    try {
      if (typeof AndroidBridge !== 'undefined' && AndroidBridge && typeof AndroidBridge.saveFile === 'function') {
        return AndroidBridge;
      }
    } catch (e) {}
    return null;
  }

  /* 当前是否跑在 APK 里。网页版没有原生桥，部分「手机专属」设置要隐藏。
     isNative 为 true 表示有原生能力（屏幕方向锁定、系统下载器、浏览器指定等）。 */
  function isNative() {
    return !!androidBridge();
  }

  /* 是否触摸为主（用于决定桌面端是否显示 hover 态、触控目标大小等） */
  function isTouch() {
    try {
      return matchMedia('(hover: none) and (pointer: coarse)').matches;
    } catch (e) { return false; }
  }

  function download(filename, content, mime) {
    try {
      const bridge = androidBridge();
      if (bridge) {
        const type = mime || 'application/json;charset=utf-8';
        const blob = content instanceof Blob ? content : new Blob([content], { type: type });
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const dataUrl = String(reader.result || '');
            const base64 = dataUrl.substring(dataUrl.indexOf(',') + 1);
            bridge.saveFile(filename, type, base64);
          } catch (err) {
            Toast.show('保存失败：' + (err.message || err), 'bad');
          }
        };
        reader.onerror = () => Toast.show('保存失败', 'bad');
        reader.readAsDataURL(blob);
        return true;
      }
      const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
      return true;
    } catch (e) {
      Toast.show('下载失败：' + (e.message || e), 'bad');
      return false;
    }
  }

  /* 用真实 <a> 打开新标签，避免 window.open 被弹窗拦截 */
  function openUrl(url) {
    if (!url) return false;
    const bridge = androidBridge();
    if (bridge && typeof bridge.openExternal === 'function' && /^https?:/i.test(url)) {
      /* APK 内 WebView 没有多标签：按设置决定交给哪个浏览器 */
      let mode = 'auto', pkg = '';
      try {
        const b = Settings.get('browser', {}) || {};
        mode = b.mode || 'auto';
        pkg = b.pkg || '';
      } catch (e) {}
      if (typeof bridge.openExternalWith === 'function') {
        bridge.openExternalWith(url, mode, pkg);
      } else {
        bridge.openExternal(url);
      }
      return true;
    }
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 500);
    return true;
  }

  /* 兜底：所有 <a href="http(s)…"> 都拦下来走 openUrl，
     否则 APK 内会走 WebViewClient.shouldOverrideUrlLoading 直接跳系统浏览器，
     绕过「外链打开方式」设置。 */
  function bindExternalLinks() {
    document.addEventListener('click', (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (!/^https?:\/\//i.test(href)) return;
      /* 已经由业务代码自行处理的（data-ext-link 等）交给它自己 */
      if (a.hasAttribute('data-ext-link')) return;
      e.preventDefault();
      e.stopPropagation();
      openUrl(href);
    }, true);
  }

  function pickFile(accept) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept || '.json';
      input.style.display = 'none';
      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) { resolve(null); return; }
        const reader = new FileReader();
        reader.onload = () => resolve({ name: file.name, text: String(reader.result || '') });
        reader.onerror = () => resolve(null);
        reader.readAsText(file, 'utf-8');
        setTimeout(() => { if (input.parentNode) input.parentNode.removeChild(input); }, 1000);
      });
      document.body.appendChild(input);
      input.click();
    });
  }

  /* ======================= 云同步（Supabase · 端点写死 · 只需同步码） =======================
     设计要点：
       · 服务器地址与 key 只在这里，UI 里完全不出现，避免用户填错或被诱导改坏
       · 三块数据分开存：board（进度看板）、mnemonic（口诀抽背）、essay（作文历史 + 服务商）
       · 推送前先拉一次做合并，避免多设备互相覆盖
       · 带超时与重试，弱网也能最终成功
     ==================================================================================== */
  const Cloud = (function () {
    const STATUS = { OFF: 'off', IDLE: 'idle', SYNCING: 'syncing', SYNCED: 'synced', ERROR: 'error' };
    const KINDS = ['board', 'mnemonic', 'essay'];
    const TIMEOUT = 15000;
    const MAX_RETRY = 3;

    let status = STATUS.OFF;
    let lastError = '';
    let lastSyncAt = 0;
    let listeners = [];
    let pendingTimer = null;
    let saving = false;
    let queue = new Map();

    function conf() { return Settings.get('cloud', {}) || {}; }
    /* 同步码统一大写、去掉空白，避免手输时大小写不一致导致「看起来同步了其实两份」 */
    function code() { return String(conf().code || '').trim().toUpperCase().replace(/\s+/g, ''); }

    /** 就绪条件：开关打开 + 有同步码（端点已内置，不再依赖用户配置） */
    function ready() { return !!(conf().enabled && code()); }

    function setStatus(s, err) {
      status = s;
      if (s === STATUS.ERROR) lastError = err || lastError;
      if (s === STATUS.SYNCED) {
        lastError = '';
        lastSyncAt = Date.now();
        try { Settings.patch({ cloud: { lastSyncAt: lastSyncAt } }); } catch (e) {}
      }
      if (s === STATUS.ERROR) {
        try { Settings.patch({ cloud: { lastError: String(err || '').slice(0, 120) } }); } catch (e) {}
      }
      listeners.forEach(function (fn) { try { fn(s); } catch (e) {} });
    }
    function onStatus(fn) { listeners.push(fn); fn(status); }

    function endpoint(name) {
      return String(CLOUD_DEFAULT.url).replace(/\/+$/, '') + '/rest/v1/rpc/' + name;
    }
    function headers() {
      return {
        'Content-Type': 'application/json',
        'apikey': CLOUD_DEFAULT.anonKey,
        'Authorization': 'Bearer ' + CLOUD_DEFAULT.anonKey
      };
    }

    /** 单次 RPC，带超时 */
    async function rpcOnce(name, body) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT) : null;
      let res;
      try {
        res = await fetch(endpoint(name), {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify(body),
          cache: 'no-store',
          signal: ctrl ? ctrl.signal : undefined
        });
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error('云端响应超时，请检查网络');
        throw new Error('连不上云端，请检查网络');
      } finally {
        if (timer) clearTimeout(timer);
      }
      if (res.status === 404) throw new Error('云端尚未初始化（缺表或函数）');
      if (res.status === 401 || res.status === 403) throw new Error('云端凭证失效');
      if (!res.ok) {
        let detail = '';
        try { const t = await res.text(); detail = t ? '：' + t.slice(0, 100) : ''; } catch (e2) {}
        throw new Error('同步失败（' + res.status + '）' + detail);
      }
      const text = await res.text();
      if (!text) return null;
      try { return JSON.parse(text); } catch (e) { return null; }
    }

    /** 带重试的 RPC（指数退避） */
    async function rpc(name, body) {
      let last;
      for (let i = 0; i < MAX_RETRY; i++) {
        try { return await rpcOnce(name, body); }
        catch (e) {
          last = e;
          if (/（4\d\d）|凭证|尚未初始化/.test(e.message)) break;
          await new Promise(function (r) { setTimeout(r, 500 * Math.pow(2, i)); });
        }
      }
      throw last;
    }

    /** 作文数据上云前裁剪：服务商配置（含 API Key）一并同步，方便换设备直接用 */
    function sanitizeEssay(e) {
      const src = e || {};
      return {
        history: (src.history || []).slice(0, 60),
        providers: (src.providers || []).map(function (p) {
          return {
            id: p.id, name: p.name, baseUrl: p.baseUrl, builtin: !!p.builtin,
            models: Array.isArray(p.models) ? p.models.slice(0, 400) : [],
            model: p.model || '',
            /* 多模型：selected 是可选模型池，model 是其中的默认模型 */
            selected: Array.isArray(p.selected) ? p.selected.slice(0, 60) : [],
            apiKey: typeof p.apiKey === 'string' ? p.apiKey : ''
          };
        }),
        activeId: src.activeId || '',
        prompt: src.prompt || ''
      };
    }

    /* ---------- 删除墓碑：本地删掉的东西，不能被云端旧数据复活 ---------- */
    const DEL_KEY = 'xz.deleted.v1';

    function tombstones() {
      const d = Store.get(DEL_KEY, null);
      if (!d || typeof d !== 'object') return { board: {}, essay: {}, provider: {} };
      return {
        board: d.board || {},
        essay: d.essay || {},
        provider: d.provider || {}
      };
    }
    function markDeleted(kind, ids) {
      const t = tombstones();
      const at = Date.now();
      (Array.isArray(ids) ? ids : [ids]).forEach(function (id) {
        if (id) t[kind][id] = at;
      });
      /* 墓碑只保留 60 天，避免无限增长 */
      const cut = at - 60 * 86400000;
      ['board', 'essay', 'provider'].forEach(function (k) {
        Object.keys(t[k]).forEach(function (id) { if (t[k][id] < cut) delete t[k][id]; });
      });
      Store.set(DEL_KEY, t);
      return t;
    }

    /* ---------- 数据结构 v4：三块数据统一带时间戳 + 墓碑 ---------- */
    function pack(kind, value, del) {
      const at = Date.now();
      if (kind === 'board') return { v: 4, at: at, done: value || [], del: del && del.board || {} };
      if (kind === 'mnemonic') return {
        v: 6, at: at,
        m: {
          favs: (value && Array.isArray(value.favs)) ? value.favs.slice(0, 4000) : [],
          mastered: (value && value.mastered) || {},
          days: (value && value.days) || {},
          ts: (value && value.ts) || {}
        }
      };
      return {
        v: 4, at: at, essay: sanitizeEssay(value),
        delH: del && del.essay || {}, delP: del && del.provider || {}
      };
    }

    function unpack(kind, payload) {
      if (!payload) return null;
      /* 兼容 v1 / v2 / v3 旧数据 */
      if (Array.isArray(payload)) return kind === 'board' ? { done: payload, at: 0, del: {} } : null;
      if (kind === 'board') return { done: payload.done || [], at: payload.at || 0, del: payload.del || {} };
      if (kind === 'mnemonic') {
        /* 兼容：早期把口诀数据存在 wheel 槽位的版本不做迁移，只认 m 字段 */
        const m = payload.m || payload.mnemonic || {};
        return {
          mnemonic: {
            favs: Array.isArray(m.favs) ? m.favs : [],
            mastered: m.mastered && typeof m.mastered === 'object' ? m.mastered : {},
            days: m.days && typeof m.days === 'object' ? m.days : {},
            ts: m.ts && typeof m.ts === 'object' ? m.ts : {}
          },
          at: payload.at || 0
        };
      }
      return {
        essay: payload.essay || payload, at: payload.at || 0,
        delH: payload.delH || {}, delP: payload.delP || {}
      };
    }

    function keyOf(kind) { return code() + (kind === 'board' ? '' : '#' + kind); }

    /* ---------- 合并规则（统一带墓碑过滤） ---------- */
    function mergeDone(localMap, remoteIds, remoteDel, localDel) {
      const out = Object.assign({}, localMap || {});
      const mine = Object.assign({}, localDel || {});
      const theirs = remoteDel || {};
      let changed = false;

      /* 1. 应用远端墓碑：远端删掉的，本机也删 */
      Object.keys(theirs).forEach(function (id) {
        if (out[id]) { delete out[id]; changed = true; }
        if (!mine[id] || mine[id] < theirs[id]) mine[id] = theirs[id];
      });

      /* 2. 应用本地墓碑：本机删掉的，不因远端存在而复活 */
      (remoteIds || []).forEach(function (id) {
        if (!id || mine[id]) return;
        if (!out[id]) { out[id] = 1; changed = true; }
      });

      /* 3. 清理：墓碑里已有的不留在完成集合里 */
      Object.keys(mine).forEach(function (id) { if (out[id]) { delete out[id]; changed = true; } });

      return { value: out, changed: changed, del: mine };
    }

    /**
     * 口诀合并：
     * - 收藏 / 已掌握 都用 ts[id].f / ts[id].m 做「最后操作时间」判定（LWW），
     *   这样在 A 机取消收藏不会被 B 机的旧并集又并回来。
     * - 没有 ts 的旧数据退化为并集，保证老备份不丢。
     * - 每日抽背次数取较大值。
     */
    function mergeMnemonic(localM, remoteM) {
      const loc = localM && typeof localM === 'object' ? localM : {};
      const rem = remoteM || {};
      let changed = false;

      const locFav = new Set(Array.isArray(loc.favs) ? loc.favs : []);
      const remFav = new Set(Array.isArray(rem.favs) ? rem.favs : []);
      const locMas = Object.assign({}, loc.mastered || {});
      const remMas = Object.assign({}, rem.mastered || {});
      const locTs = loc.ts && typeof loc.ts === 'object' ? loc.ts : {};
      const remTs = rem.ts && typeof rem.ts === 'object' ? rem.ts : {};

      const out = { favs: [], mastered: {}, days: Object.assign({}, loc.days || {}), ts: {} };
      const tsOf = function (id, f) {
        const a = locTs[id] && Number(locTs[id][f]) || 0;
        const b = remTs[id] && Number(remTs[id][f]) || 0;
        return { loc: a, rem: b, max: Math.max(a, b) };
      };
      const putTs = function (id, f, v) {
        const cur = out.ts[id] && typeof out.ts[id] === 'object' ? out.ts[id] : {};
        cur[f] = v;
        out.ts[id] = cur;
      };

      /* ---- 收藏 ---- */
      const favIds = new Set();
      locFav.forEach(function (id) { favIds.add(id); });
      remFav.forEach(function (id) { favIds.add(id); });
      favIds.forEach(function (id) {
        const inLoc = locFav.has(id);
        const inRem = remFav.has(id);
        const t = tsOf(id, 'f');
        let on;
        if (!t.loc && !t.rem) on = inLoc || inRem;               /* 旧数据：并集 */
        else if (t.loc === t.rem) on = inLoc || inRem;
        else on = t.loc > t.rem ? inLoc : inRem;                  /* 谁更晚听谁的 */
        if (on) out.favs.push(id);
        if (on !== inLoc) changed = true;
        if (t.max) putTs(id, 'f', t.max);
      });

      /* ---- 已掌握 ---- */
      const masIds = new Set();
      Object.keys(locMas).forEach(function (id) { masIds.add(id); });
      Object.keys(remMas).forEach(function (id) { masIds.add(id); });
      masIds.forEach(function (id) {
        const inLoc = !!locMas[id];
        const inRem = !!remMas[id];
        const t = tsOf(id, 'm');
        let on;
        if (!t.loc && !t.rem) on = inLoc || inRem;
        else if (t.loc === t.rem) on = inLoc || inRem;
        else on = t.loc > t.rem ? inLoc : inRem;
        if (on) {
          /* 保留较早的掌握时间，统计更准 */
          const a = Number(locMas[id]) || 0;
          const b = Number(remMas[id]) || 0;
          out.mastered[id] = (a && b) ? Math.min(a, b) : (a || b || Date.now());
        }
        if (on !== inLoc) changed = true;
        if (t.max) putTs(id, 'm', t.max);
      });

      /* ---- 每日抽背次数 ---- */
      const rd = rem.days && typeof rem.days === 'object' ? rem.days : {};
      Object.keys(rd).forEach(function (day) {
        const v = Number(rd[day]) || 0;
        const mine = Number(out.days[day]) || 0;
        if (v > mine) { out.days[day] = v; changed = true; }
      });

      return { value: out, changed: changed };
    }

    /** 作文：历史 / 服务商按 id 合并，带墓碑；最多保留 60 条 */
    function mergeEssay(localE, remoteE, remoteDelH, remoteDelP, localDel) {
      const delH = Object.assign({}, localDel && localDel.essay || {});
      const delP = Object.assign({}, localDel && localDel.provider || {});

      /* 远端墓碑先落地 */
      Object.keys(remoteDelH || {}).forEach(function (id) {
        if (!delH[id] || delH[id] < remoteDelH[id]) delH[id] = remoteDelH[id];
      });
      Object.keys(remoteDelP || {}).forEach(function (id) {
        if (!delP[id] || delP[id] < remoteDelP[id]) delP[id] = remoteDelP[id];
      });

      const out = {
        history: (Array.isArray(localE.history) ? localE.history : []).filter(function (x) { return x && !delH[x.id]; }),
        providers: (Array.isArray(localE.providers) ? localE.providers : []).filter(function (x) { return x && !delP[x.id]; }),
        activeId: localE.activeId || '',
        prompt: localE.prompt || ''
      };
      let changed = false;

      const seenH = new Set(out.history.map(function (x) { return x && x.id; }));
      ((remoteE && remoteE.history) || []).forEach(function (h) {
        if (!h || !h.id || seenH.has(h.id) || delH[h.id]) return;
        out.history.push(h); seenH.add(h.id); changed = true;
      });
      out.history.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
      if (out.history.length > 60) out.history.length = 60;

      /* 服务商：同 id 时用远端补齐空的 Key / 模型池（换设备后 Key 也能自动带过来） */
      const byId = new Map();
      out.providers.forEach(function (x) { if (x && x.id) byId.set(x.id, x); });
      ((remoteE && remoteE.providers) || []).forEach(function (p) {
        if (!p || !p.id || delP[p.id]) return;
        const mine = byId.get(p.id);
        if (!mine) { out.providers.push(p); byId.set(p.id, p); changed = true; return; }
        if (!mine.apiKey && p.apiKey) { mine.apiKey = p.apiKey; changed = true; }
        if (!mine.baseUrl && p.baseUrl) { mine.baseUrl = p.baseUrl; changed = true; }
        const ms = Array.isArray(mine.selected) ? mine.selected : [];
        const rs = Array.isArray(p.selected) ? p.selected : [];
        const add = rs.filter(function (m) { return m && ms.indexOf(m) < 0; });
        if (add.length) { mine.selected = ms.concat(add); changed = true; }
        if (!mine.model && p.model) { mine.model = p.model; changed = true; }
      });

      if (out.activeId && delP[out.activeId]) { out.activeId = out.providers[0] ? out.providers[0].id : ''; changed = true; }
      if (!out.activeId && out.providers.length) { out.activeId = out.providers[0].id; changed = true; }
      return { value: out, changed: changed, del: { essay: delH, provider: delP } };
    }

    /* ---------- 拉取 ---------- */
    async function pull() {
      if (!ready()) return null;
      setStatus(STATUS.SYNCING);
      try {
        const res = {};
        for (let i = 0; i < KINDS.length; i++) {
          const kind = KINDS[i];
          res[kind] = unpack(kind, await rpc('load_board', { p_code: keyOf(kind) }));
        }
        res.empty = !res.board && !res.mnemonic && !res.essay;
        setStatus(STATUS.SYNCED);
        return res;
      } catch (e) {
        setStatus(STATUS.ERROR, e.message);
        throw e;
      }
    }

    /** 把远端数据合并进本地（不推送），返回是否有变化 */
    async function syncDown() {
      if (!ready()) return null;
      const data = await pull();
      if (!data) return null;
      let changed = false;

      const del = tombstones();
      if (data.board) {
        const r = mergeDone(Store.get(KEYS.done, {}), data.board.done, data.board.del, del.board);
        Store.set(DEL_KEY, Object.assign(del, { board: r.del }));
        if (r.changed) { Store.set(KEYS.done, r.value); changed = true; }
      }
      if (data.mnemonic && data.mnemonic.mnemonic) {
        const r = mergeMnemonic(Store.get(KEYS.mnemonic, { favs: [], mastered: {}, days: {} }), data.mnemonic.mnemonic);
        if (r.changed) { Store.set(KEYS.mnemonic, r.value); changed = true; }
      }
      if (data.essay && data.essay.essay) {
        const r = mergeEssay(Store.get(KEYS.essay, { history: [], providers: [] }), data.essay.essay,
          data.essay.delH, data.essay.delP, del);
        Store.set(DEL_KEY, Object.assign(del, { essay: r.del.essay, provider: r.del.provider }));
        if (r.changed) { Store.set(KEYS.essay, r.value); changed = true; }
      }
      /* 云端还是空的（首次绑定）：把本机数据推上去，避免「绑了但云端没东西」 */
      if (data.empty) {
        try { await pushNow(); } catch (e) { /* 失败留给后台重试 */ }
        return { changed: changed, empty: true, seeded: true };
      }
      return { changed: changed, empty: false };
    }

    /* ---------- 推送（先合并远端再写回） ---------- */
    async function pushNow(only) {
      if (!ready()) throw new Error('请先填写同步码');
      setStatus(STATUS.SYNCING);
      try {
        const kinds = only && only.length ? only : KINDS;
        for (let i = 0; i < kinds.length; i++) {
          const kind = kinds[i];
          let payload;
          if (kind === 'board') {
            const del = tombstones();
            const local = Store.get(KEYS.done, {});
            const remote = unpack('board', await rpc('load_board', { p_code: keyOf('board') }));
            const merged = mergeDone(local, remote && remote.done, remote && remote.del, del.board);
            Store.set(KEYS.done, merged.value);
            Store.set(DEL_KEY, Object.assign(del, { board: merged.del }));
            payload = pack('board', Object.keys(merged.value), { board: merged.del });
          } else if (kind === 'mnemonic') {
            const local = Store.get(KEYS.mnemonic, { favs: [], mastered: {}, days: {} });
            const remote = unpack('mnemonic', await rpc('load_board', { p_code: keyOf('mnemonic') }));
            const merged = mergeMnemonic(local, remote && remote.mnemonic);
            Store.set(KEYS.mnemonic, merged.value);
            payload = pack('mnemonic', merged.value);
          } else {
            const del = tombstones();
            const local = Store.get(KEYS.essay, { history: [], providers: [] });
            const remote = unpack('essay', await rpc('load_board', { p_code: keyOf('essay') }));
            const merged = mergeEssay(local, remote && remote.essay, remote && remote.delH, remote && remote.delP, del);
            Store.set(KEYS.essay, merged.value);
            Store.set(DEL_KEY, Object.assign(del, { essay: merged.del.essay, provider: merged.del.provider }));
            payload = pack('essay', merged.value, merged.del);
          }
          await rpc('save_board', { p_code: keyOf(kind), p_data: payload });
        }
        setStatus(STATUS.SYNCED);
        return true;
      } catch (e) {
        setStatus(STATUS.ERROR, e.message);
        throw e;
      }
    }

    /* ---------- 增量排队上传 ---------- */
    function queueSave(kind, value) {
      if (!ready()) return;
      queue.set(kind, value === undefined ? true : value);
      clearTimeout(pendingTimer);
      pendingTimer = setTimeout(flush, 1200);
    }

    async function flush() {
      if (!ready() || saving || !queue.size) return;
      saving = true;
      const kinds = Array.from(queue.keys());
      queue.clear();
      try {
        await pushNow(kinds);
      } catch (e) {
        kinds.forEach(function (k) { queue.set(k, true); });
        clearTimeout(pendingTimer);
        pendingTimer = setTimeout(flush, 15000);
      } finally {
        saving = false;
      }
    }

    /** 解绑：只清同步码，本机数据保留 */
    function unbind() {
      Settings.patch({ cloud: { code: '', enabled: false } });
      queue.clear();
      clearTimeout(pendingTimer);
      setStatus(STATUS.OFF);
    }

    return {
      STATUS: STATUS,
      onStatus: onStatus,
      status: function () { return status; },
      error: function () { return lastError; },
      lastSyncAt: function () { return lastSyncAt; },
      ready: ready,
      pull: pull,
      syncDown: syncDown,
      pushNow: pushNow,
      queueSave: queueSave,
      markDeleted: markDeleted,
      flush: flush,
      unbind: unbind,
      refresh: function () { setStatus(ready() ? STATUS.IDLE : STATUS.OFF); }
    };
  })();

  /* ======================= 检查更新 =======================
     更新源可以后续再埋：把 manifest 地址填到 Update.setSource(url)。
     manifest 约定格式（JSON）：
       { "version": "2.1.0", "notes": "修了什么", "url": "下载页或 apk 直链" }
     没有配置更新源时，check() 返回 { noSource: true }，界面只提示"暂未开放"。
     ========================================================= */
  const Update = (function () {
    const META_KEY = 'xz.update.v1';
    const SOURCE_KEY = 'xz.updatesrc.v1';

    function source() {
      /* 内置更新源优先；只有用户手动 setSource 过才用自定义地址 */
      try {
        const custom = localStorage.getItem(SOURCE_KEY);
        if (custom) return custom;
      } catch (e) {}
      return UPDATE_DEFAULT.base + 'manifest.json';
    }
    /* 候选更新源：自定义地址 > 内置主源 > 备用镜像 */
    function sources() {
      let custom = '';
      try { custom = localStorage.getItem(SOURCE_KEY) || ''; } catch (e) {}
      if (custom) return [custom];
      return [
        UPDATE_DEFAULT.base + 'manifest.json',
        UPDATE_DEFAULT.mirror + 'manifest.json'
      ];
    }
    function setSource(url) {
      try {
        if (url) localStorage.setItem(SOURCE_KEY, String(url));
        else localStorage.removeItem(SOURCE_KEY);
      } catch (e) {}
    }
    function meta() {
      try {
        const raw = localStorage.getItem(META_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    }
    function saveMeta(m) {
      try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (e) {}
    }

    /** 版本比较：a 比 b 新返回 > 0 */
    function cmp(a, b) {
      const pa = String(a || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
      const pb = String(b || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
      for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const x = pa[i] || 0;
        const y = pb[i] || 0;
        if (x !== y) return x - y;
      }
      return 0;
    }

    async function check() {
      const list = sources();
      if (!list.length) {
        const m = { at: Date.now(), hasUpdate: false, latest: APP_VERSION, notes: '', url: '', noSource: true };
        saveMeta(m);
        return m;
      }
      /* 依次尝试候选源，第一个拿到有效 manifest 的即为本次结果 */
      let lastErr = null;
      for (let k = 0; k < list.length; k++) {
        const url = list[k];
        try {
          const m = await checkOne(url);
          if (m) { saveMeta(m); return m; }
        } catch (e) {
          lastErr = e;
        }
      }
      /* 所有源都 404 / 400 = 还没发布过版本，当作「已是最新」而不是报错 */
      if (!lastErr) {
        const m = { at: Date.now(), latest: APP_VERSION, notes: '', url: '', size: 0, sha256: '', hasUpdate: false, noSource: false };
        saveMeta(m);
        return m;
      }
      throw lastErr;
    }

    async function checkOne(url) {
      let res;
      try {
        res = await fetch(url + (url.indexOf('?') >= 0 ? '&' : '?') + '_t=' + Date.now(), { cache: 'no-store' });
      } catch (e) {
        throw new Error('连不上更新源，请检查网络');
      }
      if (!res.ok) {
        /* 404 / 400 = 这个源还没发布过版本，换下一个源 */
        if (res.status === 404 || res.status === 400) return null;
        throw new Error('更新源返回 ' + res.status);
      }
      let data;
      try { data = await res.json(); } catch (e) { throw new Error('更新源格式不正确'); }

      const latest = String(data.version || data.latest || '').trim();
      if (!latest) throw new Error('更新源缺少版本号');
      let dl = String(data.url || data.apk || '').trim();
      /* 相对文件名按 manifest 所在目录补全，发版时不用写死域名 */
      if (dl && !/^https?:\/\//i.test(dl)) {
        try {
          dl = new URL(dl, url).href;
        } catch (e) {
          dl = UPDATE_DEFAULT.base + dl.replace(/^\.?\//, '');
        }
      }
      return {
        at: Date.now(),
        latest: latest,
        notes: String(data.notes || data.changelog || ''),
        url: dl,
        size: Number(data.size || 0) || 0,
        sha256: String(data.sha256 || ''),
        hasUpdate: cmp(latest, APP_VERSION) > 0,
        noSource: false
      };
    }

    return {
      source: source,
      setSource: setSource,
      meta: meta,
      check: check,
      compare: cmp
    };
  })();

  /* ======================= 命令注册（供全局搜索） ======================= */
  const Commands = {
    list: [],
    add(items) { Commands.list = Commands.list.concat(items || []); },
    clear() { Commands.list = []; },
    search(q) {
      const s = String(q || '').trim().toLowerCase();
      if (!s) return Commands.list.slice(0, 12);
      const scored = [];
      Commands.list.forEach((c) => {
        const hay = (c.title + ' ' + (c.sub || '') + ' ' + (c.keywords || '')).toLowerCase();
        const idx = hay.indexOf(s);
        if (idx < 0) return;
        scored.push({ c: c, score: idx === 0 ? 0 : 1 + idx / 100 });
      });
      scored.sort((a, b) => a.score - b.score);
      return scored.slice(0, 40).map((x) => x.c);
    }
  };

  /* ======================= 品牌标识（书页 + 环形进度） ======================= */
  function brandMark(cls) {
    const id = 'bm' + Math.random().toString(36).slice(2, 8);
    return '<svg class="brand-mark' + (cls ? ' ' + cls : '') + '" viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="var(--b-300)"/>' +
          '<stop offset="52%" stop-color="var(--b-500)"/>' +
          '<stop offset="100%" stop-color="var(--b-700)"/>' +
        '</linearGradient>' +
        '<linearGradient id="' + id + 's" x1="0" y1="0" x2="0.45" y2="1">' +
          '<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.30"/>' +
          '<stop offset="62%" stop-color="#FFFFFF" stop-opacity="0"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<rect width="64" height="64" rx="15.5" fill="url(#' + id + ')"/>' +
      '<rect width="64" height="64" rx="15.5" fill="url(#' + id + 's)"/>' +
      '<path d="M32 17.6c-4.7-2.7-9.8-2.7-13.7 0v27.2c3.9-2.7 9-2.7 13.7 0" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M32 17.6c4.7-2.7 9.8-2.7 13.7 0v27.2c-3.9-2.7-9-2.7-13.7 0" fill="none" stroke="#fff" stroke-opacity="0.72" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="32" cy="30.6" r="5.5" fill="none" stroke="#fff" stroke-opacity="0.40" stroke-width="2.8"/>' +
      '<path d="M32 25.1a5.5 5.5 0 0 1 4.8 2.75" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>' +
      '<circle cx="32" cy="30.6" r="1.9" fill="#fff"/>' +
    '</svg>';
  }

  /**
   * 页面图标：与 App logo 同一套视觉（渐变圆角方块 + 白色线性图标），
   * 但每个页面用自己的图形，不再是千篇一律的 App logo。
   */
  function pageBadge(iconName, cls) {
    return '<span class="page-badge' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' +
      icon(iconName || 'sparkle', 'ico--badge') +
    '</span>';
  }

  /**
   * 统一页头。
   * opts: { title, icon(页面图标名), sub, actions(html), full(副标题是否独占一行) }
   */
  function pageHead(opts) {
    const o = opts || {};
    return '<header class="page-head page-head--brand">' +
      '<div class="brand">' +
        pageBadge(o.icon || 'sparkle', 'brand-mark--lg') +
        '<h1 class="page-head__title">' + escapeHtml(o.title || '') + '</h1>' +
      '</div>' +
      '<div class="page-head__actions">' + SyncDot.html() + (o.actions || '') + '</div>' +
      (o.sub ? '<p class="page-head__sub' + (o.full ? ' page-head__sub--full' : '') + '">' + o.sub + '</p>' : '') +
    '</header>';
  }

  /* ======================= 自动备份（只保留一份，每次启动覆盖） ======================= */
  const AutoBackup = {
    KEY: 'xz.autobak.v1',
    enabled() { return !!(Settings.get('backup', {}) || {}).auto; },
    /* 启动时调用：开启后覆盖上一次备份 */
    runOnBoot() {
      if (!this.enabled()) return false;
      return this.save(true);
    },
    save(silent) {
      try {
        const payload = Store.dumpWithKeys(true);
        payload.auto = true;
        payload.at = Date.now();
        const ok = Store.set(this.KEY, payload);
        if (!ok) return false;
        Settings.patch({ backup: { lastAt: payload.at } });
        if (!silent) Toast.show('已自动备份', 'ok');
        return true;
      } catch (e) {
        if (!silent) Toast.show('备份失败：' + (e.message || e), 'bad');
        return false;
      }
    },
    meta() {
      const b = Store.get(this.KEY, null);
      if (!b) return null;
      return { at: b.at || 0, size: (function () {
        try { return JSON.stringify(b).length; } catch (e) { return 0; }
      })() };
    },
    /* 从自动备份恢复 */
    restore() {
      const b = Store.get(this.KEY, null);
      if (!b) throw new Error('还没有自动备份');
      Store.load(b, false);
      return true;
    },
    clear() { Store.remove(this.KEY); }
  };

  /* ======================= 云同步状态灯 =======================
     每页顶栏统一显示：未设置=灰 / 同步中=蓝 / 已同步=绿 / 未同步或失败=红 */
  const SyncDot = (function () {
    function state() {
      if (!Cloud.ready()) return 'off';
      const s = Cloud.status();
      if (s === 'error') return 'error';
      if (s === 'syncing') return 'syncing';
      if (s === 'synced') return 'ok';
      return 'idle';
    }
    const TEXT = {
      off: '未设置云同步',
      idle: '已绑定，尚未同步',
      syncing: '正在同步…',
      ok: '已同步',
      error: '同步失败'
    };
    function html() {
      const s = state();
      const title = TEXT[s] || '';
      return '<button class="sync-dot sync-dot--' + s + '" data-act="sync-dot" data-sync-dot="' + s +
        '" type="button" title="' + escapeHtml(title) + '" aria-label="' + escapeHtml(title) + '">' +
        icon('cloud', 'ico--sm') +
        '<span class="sync-dot__led"></span>' +
      '</button>';
    }
    /* 状态变化时只改现有节点，不整页重绘 */
    function paint() {
      const s = state();
      const list = document.querySelectorAll('[data-sync-dot]');
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        el.className = el.className.replace(/sync-dot--\w+/g, 'sync-dot--' + s);
        el.setAttribute('data-sync-dot', s);
        const t = TEXT[s] || '';
        el.setAttribute('title', t);
        el.setAttribute('aria-label', t);
      }
    }
    return { html: html, paint: paint, state: state, text: function () { return TEXT[state()] || ''; } };
  })();

  /* ======================= 版本 ======================= */
  const APP_VERSION = '5.2.0';
  const APP_BUILD = '2026-12-02';

  /* ======================= 导出 ======================= */
  global.XZ = {
    $, $$, el, icon, escapeHtml,
    Store, KEYS, Settings, DEFAULT_SETTINGS, deepMerge,
    Toast, Sheet, confirmDialog,
    fmtMinutes, dateKey, fmtDateLabel, fmtTime, fmtDateTime, pad2, uid, debounce,
    ringSvg, download, pickFile, openUrl,
    brandMark, pageHead, pageBadge, AutoBackup, androidBridge, isNative, isTouch, bindExternalLinks, SyncDot,
    APP_VERSION, APP_BUILD, CLOUD_DEFAULT, UPDATE_DEFAULT,
    Cloud, Update, Commands
  };
})(window);
