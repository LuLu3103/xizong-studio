/* ==========================================================================
   口诀抽背模块
   随机 / 顺序 / 收藏 三种抽法 · 科目与章节筛选 · 口诀与解释分步揭示
   已掌握标记 · 今日抽背与连续天数统计 · 与云同步联动
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Store, KEYS, Toast, pageHead } = XZ;

  /* ======================= 常量 ======================= */
  const SUBJECT_ORDER = ['med', 'surgery', 'pathology', 'physiology', 'biochemistry'];
  const SUBJECT_LABEL = {
    med: '内科', surgery: '外科', pathology: '病理',
    physiology: '生理', biochemistry: '生化'
  };
  const MAX_DRAWS_PER_DAY = 4000;

  /* ======================= 数据加载 ======================= */
  let DATA = null;
  let loading = null;

  function normalize(raw) {
    const items = (raw && raw.items) || [];
    const out = [];
    for (let k = 0; k < items.length; k++) {
      const it = items[k];
      const blocks = [];
      const texts = [it.t, it.c, it.e, it.q];
      for (let bi = 0; bi < (it.b || []).length; bi++) {
        const raw2 = it.b[bi];
        const kind = raw2[0] === 1 ? 'mapping' : 'text';
        const parts = [];
        for (let pi = 0; pi < (raw2[1] || []).length; pi++) {
          const p = raw2[1][pi];
          const part = { text: p[0] || '', color: p[1] || '', bold: !!p[2] };
          parts.push(part);
          if (part.text) texts.push(part.text);
        }
        blocks.push({ kind: kind, parts: parts });
      }
      out.push({
        id: it.i,
        number: it.n,
        subject: it.s,
        chapter: it.c || '',
        section: it.e || '',
        title: it.t || '',
        scope: it.q || '',
        blocks: blocks,
        _text: texts.filter(Boolean).join(' ').toLowerCase()
      });
    }
    return out;
  }

  function loadData() {
    if (DATA) return Promise.resolve(DATA);
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      if (global.MNEMONIC_DATA) {
        DATA = normalize(global.MNEMONIC_DATA);
        resolve(DATA);
        return;
      }
      const s = document.createElement('script');
      s.src = './assets/data/mnemonics.js';
      s.async = true;
      s.onload = function () {
        if (!global.MNEMONIC_DATA) { reject(new Error('口诀数据格式不正确')); return; }
        DATA = normalize(global.MNEMONIC_DATA);
        resolve(DATA);
      };
      s.onerror = function () { reject(new Error('口诀数据加载失败')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  /* ======================= 本地数据 =======================
     收藏与已掌握都带「最后一次操作时间」ts[id] = { f, m }，
     这样云同步时取消收藏 / 取消已掌握不会被并集规则又并回来。 */
  const EMPTY = { favs: [], mastered: {}, days: {}, ts: {} };

  function readLocal() {
    const d = Store.get(KEYS.mnemonic, null);
    if (!d || typeof d !== 'object') return { favs: [], mastered: {}, days: {}, ts: {} };
    return {
      favs: Array.isArray(d.favs) ? d.favs.filter(function (x) { return typeof x === 'string'; }) : [],
      mastered: d.mastered && typeof d.mastered === 'object' ? d.mastered : {},
      days: d.days && typeof d.days === 'object' ? d.days : {},
      ts: d.ts && typeof d.ts === 'object' ? d.ts : {}
    };
  }

  function stamp(d, id, field, at) {
    const cur = d.ts[id] && typeof d.ts[id] === 'object' ? d.ts[id] : {};
    cur[field] = at;
    d.ts[id] = cur;
  }

  function writeLocal(d) {
    Store.set(KEYS.mnemonic, d);
    XZ.Cloud.queueSave('mnemonic', d);
  }

  function isFav(id) { return readLocal().favs.indexOf(id) >= 0; }
  function isMastered(id) { return !!readLocal().mastered[id]; }

  function toggleFav(id) {
    const d = readLocal();
    const i = d.favs.indexOf(id);
    const on = i < 0;
    if (on) d.favs.push(id); else d.favs.splice(i, 1);
    stamp(d, id, 'f', Date.now());
    writeLocal(d);
    return on;
  }

  function toggleMastered(id) {
    const d = readLocal();
    const on = !d.mastered[id];
    if (on) d.mastered[id] = Date.now(); else delete d.mastered[id];
    stamp(d, id, 'm', Date.now());
    writeLocal(d);
    return on;
  }

  function bumpTodayDraw() {
    const d = readLocal();
    const key = XZ.dateKey();
    d.days[key] = Math.min(MAX_DRAWS_PER_DAY, (Number(d.days[key]) || 0) + 1);
    writeLocal(d);
  }

  /* 统计：供今日页、设置页、海报使用 */
  function stats() {
    const d = readLocal();
    const today = Number(d.days[XZ.dateKey()]) || 0;
    let streak = 0;
    for (let i = 0; i < 400; i++) {
      const key = XZ.dateKey(new Date(Date.now() - i * 86400000));
      const n = Number(d.days[key]) || 0;
      if (n > 0) streak++;
      else if (i > 0) break;
    }
    let totalDraws = 0;
    Object.keys(d.days).forEach(function (k) { totalDraws += Number(d.days[k]) || 0; });
    return {
      today: today,
      streak: streak,
      totalDraws: totalDraws,
      mastered: Object.keys(d.mastered).length,
      favs: d.favs.length,
      days: Object.keys(d.days).length
    };
  }

  /* ======================= 视图状态 ======================= */
  const state = {
    mode: 'random',      // random | order | fav | mastered
    subject: 'all',
    chapter: 'all',
    q: '',
    skipMastered: false
  };
  let pool = [];
  let drawn = new Set();
  let index = 0;
  let current = null;
  let revealedM = false;
  let revealedE = false;

  const termsOf = function (q) {
    return String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  };

  function sortItems(items) {
    const subjIdx = new Map(SUBJECT_ORDER.map(function (s, i) { return [s, i]; }));
    const chapOrder = new Map();
    let ci = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const key = it.subject + '|' + it.chapter;
      if (!chapOrder.has(key)) chapOrder.set(key, ci++);
    }
    return items.slice().sort(function (a, b) {
      const sa = subjIdx.has(a.subject) ? subjIdx.get(a.subject) : 99;
      const sb = subjIdx.has(b.subject) ? subjIdx.get(b.subject) : 99;
      if (sa !== sb) return sa - sb;
      const ka = chapOrder.get(a.subject + '|' + a.chapter) || 0;
      const kb = chapOrder.get(b.subject + '|' + b.chapter) || 0;
      if (ka !== kb) return ka - kb;
      return (a.number || 0) - (b.number || 0);
    });
  }

  /* ======================= 渲染工具 ======================= */
  function highlight(text, terms) {
    const safe = escapeHtml(text);
    if (!terms || !terms.length) return safe;
    let pat = '';
    try {
      pat = terms.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|');
    } catch (e) { return safe; }
    if (!pat) return safe;
    try { return safe.replace(new RegExp('(' + pat + ')', 'gi'), '<mark>$1</mark>'); }
    catch (e) { return safe; }
  }

  function renderBlock(b, terms) {
    const parts = b.parts || [];
    let inner = '';
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const txt = highlight(p.text, terms);
      if (p.color === 'blue' || p.color === 'red') {
        inner += '<span class="mn-c-' + p.color + (p.bold ? ' is-bold' : '') + '">' + txt + '</span>';
      } else if (p.bold) {
        inner += '<b>' + txt + '</b>';
      } else {
        inner += txt;
      }
    }
    if (b.kind === 'mapping') return '<div class="mn-map">' + inner + '</div>';
    return '<div class="mn-txt">' + inner + '</div>';
  }

  /* ======================= 主渲染 ======================= */
  function render() {
    const d = readLocal();
    const st = stats();
    const hasData = !!DATA;

    return pageHead({
      title: '口诀',
      icon: 'zap',
      actions:
        '<button class="icon-btn" data-act="mn-stats" title="掌握度统计" aria-label="掌握度统计">' + icon('chart') + '</button>' +
        '<button class="icon-btn" data-act="mn-help" title="怎么用" aria-label="怎么用">' + icon('info') + '</button>',
      sub: hasData
        ? (DATA.length + ' 条口诀 · 已掌握 ' + st.mastered + ' 条 · 今日抽背 ' + st.today + ' 条')
        : '正在加载口诀题库…',
      full: true
    }) +

    '<div class="stack">' +

      /* 模式切换 */
      '<section class="card card--pad mn-modes">' +
        '<div class="segmented mn-seg" role="group" aria-label="抽取模式">' +
          '<button class="segmented__btn' + (state.mode === 'random' ? ' is-active' : '') + '" data-mode="random" type="button">随机抽</button>' +
          '<button class="segmented__btn' + (state.mode === 'order' ? ' is-active' : '') + '" data-mode="order" type="button">按顺序</button>' +
          '<button class="segmented__btn' + (state.mode === 'fav' ? ' is-active' : '') + '" data-mode="fav" type="button">收藏' +
            '<span class="mn-seg__count num">' + d.favs.length + '</span></button>' +
          '<button class="segmented__btn' + (state.mode === 'mastered' ? ' is-active' : '') + '" data-mode="mastered" type="button">已掌握' +
            '<span class="mn-seg__count num">' + Object.keys(d.mastered).length + '</span></button>' +
        '</div>' +
      '</section>' +

      /* 筛选 */
      '<section class="card card--pad mn-filters">' +
        '<div class="mn-chips" id="mnChips"></div>' +
        '<div class="mn-filter-row">' +
          '<div class="search" id="mnSearch">' +
            icon('search') +
            '<input class="input" type="search" placeholder="搜口诀、章节、关键词…" value="' + escapeHtml(state.q) + '" autocomplete="off">' +
          '</div>' +
          '<button class="filter-chip" data-act="toggle-skip" aria-pressed="' + (state.skipMastered ? 'true' : 'false') + '">' +
            icon('check', 'ico--sm') + '<span>跳过已掌握</span>' +
          '</button>' +
        '</div>' +
        '<div class="mn-select" id="mnChapters"></div>' +
      '</section>' +

      /* 卡片区 */
      '<div id="mnStage"></div>' +

      /* 操作区 */
      '<section class="card card--pad mn-controls" id="mnControls"></section>' +

      /* 快捷键提示 */
      '<p class="mn-hint">' +
        '<kbd>→</kbd> 下一个 · <kbd>R</kbd> 换一个 · <kbd>E</kbd> 口诀 · <kbd>Q</kbd> 解释 · <kbd>F</kbd> 收藏 · <kbd>M</kbd> 已掌握' +
      '</p>' +

    '</div>';
  }

  function chipsHtml() {
    const present = new Set();
    for (let i = 0; i < DATA.length; i++) present.add(DATA[i].subject);
    const order = SUBJECT_ORDER.filter(function (s) { return present.has(s); });
    present.forEach(function (s) { if (SUBJECT_ORDER.indexOf(s) < 0) order.push(s); });

    let html = '<button class="chip' + (state.subject === 'all' ? ' is-active' : '') + '" data-subject="all" type="button">全部</button>';
    for (let i = 0; i < order.length; i++) {
      const s = order[i];
      html += '<button class="chip' + (state.subject === s ? ' is-active' : '') + '" data-subject="' + escapeHtml(s) + '" type="button">' +
        escapeHtml(SUBJECT_LABEL[s] || s) + '</button>';
    }
    return html;
  }

  function chaptersHtml() {
    const seen = new Set();
    const chapters = [];
    const local = readLocal();
    for (let i = 0; i < DATA.length; i++) {
      const it = DATA[i];
      if (state.mode === 'fav' && local.favs.indexOf(it.id) < 0) continue;
      if (state.mode === 'mastered' && !local.mastered[it.id]) continue;
      if (state.subject !== 'all' && it.subject !== state.subject) continue;
      if (it.chapter && !seen.has(it.chapter)) { seen.add(it.chapter); chapters.push(it.chapter); }
    }
    if (!chapters.length) return '';

    const cur = state.chapter === 'all' || chapters.indexOf(state.chapter) < 0 ? 'all' : state.chapter;
    let html = '<select class="mn-select__el" id="mnChapterSel" aria-label="按章节筛选">' +
      '<option value="all"' + (cur === 'all' ? ' selected' : '') + '>全部章节（' + chapters.length + ' 个）</option>';
    for (let i = 0; i < chapters.length; i++) {
      const c = chapters[i];
      html += '<option value="' + escapeHtml(c) + '"' + (cur === c ? ' selected' : '') + '>' + escapeHtml(c) + '</option>';
    }
    html += '</select>';
    return html;
  }

  function cardHtml() {
    if (!current) return '';
    const it = current;
    const terms = termsOf(state.q);
    const label = SUBJECT_LABEL[it.subject] || it.subject;
    const fav = isFav(it.id);
    const mastered = isMastered(it.id);

    const mBlocks = it.blocks.filter(function (b) { return b.kind === 'mapping'; });
    const eBlocks = it.blocks.filter(function (b) { return b.kind !== 'mapping'; });

    let prog = '';
    if (state.mode === 'order') prog = (index + 1) + ' / ' + pool.length;
    else if (state.mode === 'fav') prog = pool.length + ' 条收藏';
    else if (state.mode === 'mastered') prog = pool.length + ' 条已掌握';
    else prog = '已抽 ' + drawn.size + ' / ' + pool.length;

    return '<section class="card card--pad mn-card">' +
      '<div class="mn-head">' +
        '<span class="mn-tag">' + escapeHtml(label) + '</span>' +
        (it.number != null ? '<span class="mn-num num">#' + it.number + '</span>' : '') +
        '<span class="mn-prog num">' + prog + '</span>' +
        '<button class="mn-fav' + (fav ? ' is-on' : '') + '" data-act="mn-fav" type="button" aria-label="收藏" aria-pressed="' + fav + '">' +
          (fav ? '★' : '☆') +
        '</button>' +
      '</div>' +

      (it.title ? '<h2 class="mn-title">' + highlight(it.title, terms) + '</h2>' : '') +

      (mBlocks.length
        ? '<div class="mn-zone' + (revealedM ? ' is-open' : '') + '" data-zone="m" role="button" tabindex="0" aria-label="显示口诀">' +
            '<div class="mn-zone__body">' + mBlocks.map(function (b) { return renderBlock(b, terms); }).join('') + '</div>' +
            '<div class="mn-zone__veil"><span class="mn-zone__pill">' + icon('zap', 'ico--sm') + '点击看口诀</span></div>' +
          '</div>'
        : '') +

      (eBlocks.length
        ? '<div class="mn-zone mn-zone--alt' + (revealedE ? ' is-open' : '') + '" data-zone="e" role="button" tabindex="0" aria-label="显示解释">' +
            '<div class="mn-zone__body">' + eBlocks.map(function (b) { return renderBlock(b, terms); }).join('') + '</div>' +
            '<div class="mn-zone__veil"><span class="mn-zone__pill">' + icon('book', 'ico--sm') + '点击看解释</span></div>' +
          '</div>'
        : '') +

      '<div class="mn-meta">' +
        (it.chapter || it.section
          ? '<span class="mn-loc">' + highlight([it.chapter, it.section].filter(Boolean).join(' · '), terms) + '</span>'
          : '') +
        (it.scope ? '<span class="mn-scope">' + highlight(it.scope, terms) + '</span>' : '') +
      '</div>' +

      '<div class="mn-acts">' +
        '<button class="btn btn--sm' + (mastered ? ' btn--primary' : '') + '" data-act="mn-master" type="button">' +
          icon(mastered ? 'check' : 'plus', 'ico--sm') + (mastered ? '取消已掌握' : '标记已掌握') +
        '</button>' +
        '<button class="btn btn--sm' + (fav ? ' btn--fav-on' : ' btn--ghost') + '" data-act="mn-fav" type="button">' +
          (fav ? '★ 取消收藏' : '☆ 收藏') +
        '</button>' +
        '<button class="btn btn--sm btn--ghost" data-act="mn-reveal-all" type="button">' +
          (revealedM && revealedE ? '收起' : '全部展开') +
        '</button>' +
      '</div>' +
    '</section>';
  }

  function controlsHtml() {
    const isOrder = state.mode === 'order';
    return '<div class="mn-ctl-row">' +
      (isOrder
        ? '<button class="btn btn--sm" data-act="mn-prev" type="button">' + icon('left', 'ico--sm') + '上一个</button>' +
          '<button class="btn btn--sm btn--primary" data-act="mn-next" type="button">下一个' + icon('right', 'ico--sm') + '</button>'
        : '<button class="btn btn--sm btn--primary btn--block" data-act="mn-next" type="button">换一个' + icon('refresh', 'ico--sm') + '</button>') +
      '<button class="btn btn--sm btn--ghost" data-act="mn-reset" type="button">重置本轮</button>' +
    '</div>';
  }

  function emptyHtml(iconName, title, desc, showReset) {
    return '<section class="card"><div class="empty">' +
      '<div class="empty__icon">' + icon(iconName || 'search', 'ico--lg') + '</div>' +
      '<div class="empty__title">' + escapeHtml(title) + '</div>' +
      '<div class="empty__text">' + escapeHtml(desc) + '</div>' +
      (showReset ? '<button class="btn btn--sm btn--primary mt-2" data-act="mn-reset" type="button">重置本轮</button>' : '') +
    '</div></section>';
  }

  function paint() {
    const stage = $('#mnStage');
    const ctl = $('#mnControls');
    if (!stage) return;

    if (!DATA) {
      stage.innerHTML = '<section class="card"><div class="empty">' +
        '<div class="empty__icon">' + icon('clock', 'ico--lg') + '</div>' +
        '<div class="empty__title">口诀题库加载中</div>' +
        '<div class="empty__text">首次进入需要读取本地题库，请稍候</div></div></section>';
      if (ctl) ctl.innerHTML = '';
      return;
    }

    if (!pool.length) {
      if (state.mode === 'fav') {
        stage.innerHTML = emptyHtml('bookmark', '收藏还是空的', '看到想记住的口诀，点「收藏」收进来', false);
      } else if (state.mode === 'mastered') {
        stage.innerHTML = emptyHtml('check', '已掌握库还是空的', '背下来的口诀点「标记已掌握」，就会进这里', false);
      } else if (state.q) {
        stage.innerHTML = emptyHtml('search', '没有匹配的口诀', '换个关键词，或者清掉筛选条件', false);
      } else {
        stage.innerHTML = emptyHtml('search', '没有符合条件的口诀', '换个科目或章节试试', false);
      }
      if (ctl) ctl.innerHTML = '';
      return;
    }

    if (!current) {
      stage.innerHTML = emptyHtml('zap', '准备开始', '点下面的按钮抽第一条', false);
      if (ctl) ctl.innerHTML = controlsHtml();
      return;
    }

    stage.innerHTML = cardHtml();
    if (ctl) ctl.innerHTML = controlsHtml();
    const host = document.getElementById('view');
    if (host) updateHeadSub(host);
  }

  /* ======================= 抽题逻辑 ======================= */
  function computePool() {
    const terms = termsOf(state.q);
    const local = readLocal();
    const favs = local.favs;
    const mastered = local.mastered;

    return DATA.filter(function (it) {
      if (state.mode === 'fav' && favs.indexOf(it.id) < 0) return false;
      if (state.mode === 'mastered' && !mastered[it.id]) return false;
      if (state.subject !== 'all' && it.subject !== state.subject) return false;
      if (state.chapter !== 'all' && it.chapter !== state.chapter) return false;
      if (state.skipMastered && state.mode !== 'mastered' && mastered[it.id]) return false;
      if (!terms.length) return true;
      for (let i = 0; i < terms.length; i++) {
        if (it._text.indexOf(terms[i]) < 0) return false;
      }
      return true;
    });
  }

  function refreshPool() {
    if (!DATA) return;
    pool = computePool();
    drawn = new Set();
    index = 0;
    current = null;
    revealedM = false;
    revealedE = false;
  }

  /* 取消收藏 / 取消已掌握后：重算池子但保留当前卡片，方便反悔 */
  function rebuildPoolKeep() {
    if (!DATA) return;
    const keepId = current ? current.id : null;
    pool = computePool();
    if (keepId) {
      index = pool.findIndex(function (it) { return it.id === keepId; });
      if (index < 0) index = 0;
    }
  }

  function updateSegCounts() {
    const local = readLocal();
    const favBtn = $('.segmented__btn[data-mode="fav"] .mn-seg__count');
    const masBtn = $('.segmented__btn[data-mode="mastered"] .mn-seg__count');
    if (favBtn) favBtn.textContent = local.favs.length;
    if (masBtn) masBtn.textContent = Object.keys(local.mastered).length;
  }

  function draw(step) {
    if (!pool.length) { current = null; paint(); return; }

    if (state.mode === 'order') {
      index = (index + (step || 1) + pool.length) % pool.length;
      current = pool[index];
      revealedM = false;
      revealedE = false;
      paint();
      return;
    }

    const available = pool.filter(function (it) { return !drawn.has(it.id); });
    if (!available.length) {
      current = null;
      const stage = $('#mnStage');
      if (stage) {
        stage.innerHTML = emptyHtml('trophy', '本轮已抽完', '共 ' + pool.length + ' 条，全部抽过一遍了', true);
        const ctl = $('#mnControls');
        if (ctl) ctl.innerHTML = '';
      }
      return;
    }

    const pick = available[Math.floor(Math.random() * available.length)];
    current = pick;
    drawn.add(pick.id);
    revealedM = false;
    revealedE = false;
    bumpTodayDraw();
    paint();
  }

  function resetRound() {
    drawn = new Set();
    index = 0;
    current = null;
    revealedM = false;
    revealedE = false;
    if (!pool.length) { paint(); return; }
    draw(1);
  }

  /* ======================= 事件 ======================= */
  function bindEvents(root, app) {
    /* 模式 */
    root.addEventListener('click', function (e) {
      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) {
        const m = modeBtn.dataset.mode;
        if (m === state.mode) return;
        state.mode = m;
        $$('.segmented__btn', root).forEach(function (b) { b.classList.toggle('is-active', b.dataset.mode === m); });
        rebuildChapters();
        refreshPool();
        if (pool.length) draw(1); else paint();
        return;
      }

      /* 科目 */
      const subjBtn = e.target.closest('[data-subject]');
      if (subjBtn) {
        const s = subjBtn.dataset.subject;
        if (s === state.subject) return;
        state.subject = s;
        state.chapter = 'all';
        $$('#mnChips .chip', root).forEach(function (b) { b.classList.toggle('is-active', b.dataset.subject === s); });
        rebuildChapters();
        refreshPool();
        if (pool.length) draw(1); else paint();
        return;
      }

      /* 章节（下拉） */
      const chapSel = e.target.closest('#mnChapterSel');
      if (chapSel) {
        const c = chapSel.value || 'all';
        if (c === state.chapter) return;
        state.chapter = c;
        refreshPool();
        if (pool.length) draw(1); else paint();
        return;
      }

      /* 揭示区域 */
      const zone = e.target.closest('[data-zone]');
      if (zone) {
        if (zone.dataset.zone === 'm') revealedM = !revealedM;
        else revealedE = !revealedE;
        zone.classList.toggle('is-open', zone.dataset.zone === 'm' ? revealedM : revealedE);
        const acts = $('.mn-acts', root);
        if (acts) {
          const all = revealedM && revealedE;
          const btn = $('[data-act="mn-reveal-all"]', acts);
          if (btn) btn.innerHTML = all ? '收起' : '全部展开';
        }
        return;
      }

      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.dataset.act;

      if (name === 'mn-next') { draw(1); return; }
      if (name === 'mn-prev') { draw(-1); return; }
      if (name === 'mn-reset') { resetRound(); return; }

      if (name === 'mn-fav') {
        if (!current) return;
        const on = toggleFav(current.id);
        Toast.show(on ? '已收藏' : '已取消收藏', 'ok');
        updateSegCounts();
        if (state.mode === 'fav') {
          /* 收藏库里取消收藏：换下一条 */
          refreshPool();
          if (pool.length) draw(1); else paint();
        } else {
          rebuildPoolKeep();
          paint();
        }
        return;
      }

      if (name === 'mn-master') {
        if (!current) return;
        const on = toggleMastered(current.id);
        Toast.show(on ? '已标记掌握' : '已取消已掌握', 'ok');
        updateSegCounts();
        if (state.mode === 'mastered') {
          refreshPool();
          if (pool.length) draw(1); else paint();
        } else if (state.skipMastered && on) {
          draw(1);
        } else {
          rebuildPoolKeep();
          paint();
        }
        return;
      }

      if (name === 'mn-reveal-all') {
        const anyClosed = !revealedM || !revealedE;
        revealedM = anyClosed;
        revealedE = anyClosed;
        paint();
        return;
      }

      if (name === 'toggle-skip') {
        state.skipMastered = !state.skipMastered;
        act.setAttribute('aria-pressed', state.skipMastered ? 'true' : 'false');
        refreshPool();
        if (pool.length) draw(1); else paint();
        return;
      }

      if (name === 'mn-stats') { statsSheet(); return; }
      if (name === 'mn-help') { helpSheet(); return; }
    });

    /* 搜索 */
    const input = $('#mnSearch input', root);
    if (input) {
      let composing = false;
      let timer = null;
      const run = function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          state.q = input.value;
          state.chapter = 'all';
          rebuildChapters();
          refreshPool();
          if (pool.length) draw(1); else paint();
        }, 220);
      };
      input.addEventListener('compositionstart', function () { composing = true; });
      input.addEventListener('compositionend', function () { composing = false; run(); });
      input.addEventListener('input', function () { if (!composing) run(); });
    }

    /* 键盘 */
    root._mnKey = function (e) {
      if (XZ.Sheet.isOpen()) return;
      const el = document.activeElement;
      const inField = el && /input|textarea|select/i.test(el.tagName);
      if (inField) return;
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); draw(1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); if (state.mode === 'order') draw(-1); return; }
      if (e.key === 'r' || e.key === 'R') { e.preventDefault(); draw(1); return; }
      if (e.key === 'e' || e.key === 'E') { e.preventDefault(); revealedM = !revealedM; paint(); return; }
      if (e.key === 'q' || e.key === 'Q') { e.preventDefault(); revealedE = !revealedE; paint(); return; }
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); const b = $('[data-act="mn-fav"]', root); if (b) b.click(); return; }
      if (e.key === 'm' || e.key === 'M') { e.preventDefault(); const b = $('[data-act="mn-master"]', root); if (b) b.click(); return; }
    };
    document.addEventListener('keydown', root._mnKey);
  }

  function rebuildChips() {
    const box = $('#mnChips');
    if (box) box.innerHTML = chipsHtml();
  }

  function rebuildChapters() {
    const box = $('#mnChapters');
    if (!box) return;
    const html = chaptersHtml();
    box.innerHTML = html;
    box.hidden = !html;
  }  /* ======================= 统计 / 说明 面板 ======================= */
  function statsSheet() {
    if (!DATA) return;
    const st = stats();
    const d = readLocal();

    const rows = SUBJECT_ORDER.map(function (s) {
      let total = 0;
      let master = 0;
      for (let i = 0; i < DATA.length; i++) {
        if (DATA[i].subject !== s) continue;
        total++;
        if (d.mastered[DATA[i].id]) master++;
      }
      if (!total) return '';
      const p = Math.round((master / total) * 100);
      return '<div class="mn-stat-row">' +
        '<span class="mn-stat-row__name">' + escapeHtml(SUBJECT_LABEL[s]) + '</span>' +
        '<span class="mn-stat-row__bar bar bar--sm"><span class="bar__fill" style="width:' + p + '%"></span></span>' +
        '<span class="mn-stat-row__val num">' + master + '<i>/' + total + '</i></span>' +
      '</div>';
    }).join('');

    XZ.Sheet.open(
      '<h3 class="sheet__title">口诀掌握度</h3>' +
      '<div class="stat-row">' +
        '<div class="stat"><div class="stat__num num">' + st.mastered + '</div><div class="stat__label">已掌握</div></div>' +
        '<div class="stat"><div class="stat__num num">' + DATA.length + '</div><div class="stat__label">题库总数</div></div>' +
        '<div class="stat"><div class="stat__num num">' + st.favs + '</div><div class="stat__label">收藏</div></div>' +
      '</div>' +
      '<div class="stat-row mt-2">' +
        '<div class="stat"><div class="stat__num num">' + st.today + '</div><div class="stat__label">今日抽背</div></div>' +
        '<div class="stat"><div class="stat__num num">' + st.streak + '</div><div class="stat__label">连续天数</div></div>' +
        '<div class="stat"><div class="stat__num num">' + st.days + '</div><div class="stat__label">累计天数</div></div>' +
      '</div>' +
      '<div class="divider"></div>' +
      '<div class="sheet__label">各科掌握进度</div>' +
      '<div class="stack stack--sm">' + rows + '</div>' +
      '<button class="btn btn--block btn--primary mt-3" data-act="mn-stats-close">知道了</button>',
      { onMount: function (panel) {
          panel.addEventListener('click', function (e) {
            if (e.target.closest('[data-act="mn-stats-close"]')) XZ.Sheet.close();
          });
        } }
    );
  }

  function helpSheet() {
    XZ.Sheet.open(
      '<h3 class="sheet__title">口诀怎么用</h3>' +
      '<div class="doc">' +
        '<h4>抽背</h4>' +
        '<p>「随机抽」从当前筛选范围里随机取一条，抽过的不重复，抽完一轮可以重置。「按顺序」按科目 → 章节 → 编号依次过，适合系统过一遍。「收藏」和「已掌握」是两个自己的库，只列你标过的。</p>' +
        '<h4>先回忆，再揭示</h4>' +
        '<p>卡片上的口诀和解释默认盖住，先自己想，想不起来再点开对答案。这个「先回忆再看」的过程才是抽背真正起作用的地方。</p>' +
        '<h4>收藏与已掌握</h4>' +
        '<p>点「收藏」进收藏库，点「标记已掌握」进已掌握库；两个都是开关，再点一次就能取消。打开「跳过已掌握」后，随机抽会绕过这些，让你把时间花在还没记住的上。</p>' +
        '<h4>筛选</h4>' +
        '<p>上方可按科目筛选，章节用下拉菜单选，搜不到目标时直接选「全部章节」。搜索框支持多关键词（空格分隔，全部命中才显示）。</p>' +
        '<h4>快捷键</h4>' +
        '<p><b>→</b> 下一个 · <b>R</b> 换一个 · <b>E</b> 口诀 · <b>Q</b> 解释 · <b>F</b> 收藏 · <b>M</b> 已掌握</p>' +
        '<h4>数据</h4>' +
        '<p>收藏、已掌握、每日抽背次数都存在本机；开启云同步后会跟进度看板、作文一起同步到你的其他设备。</p>' +
      '</div>' +
      '<button class="btn btn--block btn--primary mt-3" data-act="mn-help-close">开始抽背</button>',
      { onMount: function (panel) {
          panel.addEventListener('click', function (e) {
            if (e.target.closest('[data-act="mn-help-close"]')) XZ.Sheet.close();
          });
        } }
    );
  }

  /* ======================= 导出 ======================= */
  function render2() {
    const html = render();
    return html;
  }

  function updateHeadSub(root) {
    if (!DATA) return;
    const sub = $('.page-head__sub', root);
    if (!sub) return;
    const st = stats();
    sub.textContent = DATA.length + ' 条口诀 · 已掌握 ' + st.mastered + ' 条 · 今日抽背 ' + st.today + ' 条';
  }

  function mount(root, app) {
    loadData().then(function () {
      if (!document.body.contains(root)) return;
      updateHeadSub(root);
      rebuildChips();
      rebuildChapters();
      refreshPool();
      if (pool.length) draw(1); else paint();
    }).catch(function (err) {
      const stage = $('#mnStage');
      if (stage) {
        stage.innerHTML = emptyHtml('alert', '口诀题库加载失败', err.message || '请刷新页面重试', false);
      }
    });
    bindEvents(root, app);
  }

  global.Mnemonic = {
    render: render,
    mount: mount,
    stats: stats,
    loadData: loadData,
    /* 题库条数（数据未加载时为 0），供统计与自测使用 */
    total: function () { return DATA ? DATA.length : 0; },
    SUBJECT_LABEL: SUBJECT_LABEL
  };
})(window);
