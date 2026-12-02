/* ==========================================================================
   讲义阅读器模块
   双讲义 · 三层目录（讲义 → 科目 → 章 → 节）· 搜索 · 可配置 PDF 源 · 页码定位
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Settings, Toast, Store, pageHead } = XZ;

  const TOC = global.TOC_DATA || { lectures: {} };
  const RECENT_KEY = 'xz.reader.recent.v1';

  /* ======================= 索引 ======================= */
  const index = (function () {
    const lectures = Object.keys(TOC.lectures || {}).map((k) => TOC.lectures[k]);
    const byLecture = {};
    lectures.forEach((lec) => {
      const all = [];
      (lec.parts || []).forEach((part) => {
        (part.chapters || []).forEach((ch) => {
          const secs = ch.sections && ch.sections.length ? ch.sections : [];
          if (!secs.length) {
            all.push({ lecture: lec, part: part, chapter: ch, section: null });
          } else {
            secs.forEach((sec) => all.push({ lecture: lec, part: part, chapter: ch, section: sec }));
          }
        });
      });
      byLecture[lec.id] = all;
    });
    return { lectures: lectures, byLecture: byLecture };
  })();

  /* ======================= 状态 ======================= */
  const state = {
    lectureId: null,
    partId: null,
    query: '',
    openChapters: {},
    recent: []
  };

  function initState() {
    if (!state.lectureId) {
      state.lectureId = Settings.get('board.lastLecture', index.lectures[0] && index.lectures[0].id);
      if (!TOC.lectures[state.lectureId]) state.lectureId = index.lectures[0] && index.lectures[0].id;
    }
    state.recent = Store.get(RECENT_KEY, []);
    if (!Array.isArray(state.recent)) state.recent = [];
  }

  function lecture() { return TOC.lectures[state.lectureId] || index.lectures[0]; }
  function parts() { const l = lecture(); return (l && l.parts) || []; }

  function currentPart() {
    const ps = parts();
    if (!state.partId || !ps.some((p) => p.id === state.partId)) {
      state.partId = ps[0] && ps[0].id;
    }
    return ps.find((p) => p.id === state.partId) || ps[0];
  }

  /* ======================= PDF 地址 ======================= */
  function pdfBase() {
    const b = String(Settings.get('pdfBase', '') || '').trim();
    if (!b) return '';
    return b.replace(/\/+$/, '') + '/';
  }

  function chunkUrl(entry) {
    const base = pdfBase();
    if (!base) return '';
    let f = entry.file || entry.srcFile || '';
    f = String(f).replace(/^\/+/, '');
    return base + f;
  }

  function pageUrl(entry, page) {
    const u = chunkUrl(entry);
    if (!u) return '';
    return u + '#page=' + (page || 1);
  }

  /* ======================= 打开 ======================= */
  function openEntry(ctx, opts) {
    const target = ctx.section || ctx.chapter;
    if (!target) { Toast.show('这个条目没有关联页码', 'bad'); return; }
    const url = pageUrl(target, target.page || 1);
    if (!url) {
      Toast.show('请先在设置里配置讲义 PDF 源地址', 'bad');
      global.App.go('settings');
      return;
    }
    rememberRecent(ctx, target);
    if (opts && opts.inline) previewSheet(ctx, target, url);
    else XZ.openUrl(url);
  }

  function rememberRecent(ctx, target) {
    const item = {
      at: Date.now(),
      lecture: ctx.lecture.name,
      part: ctx.part.name,
      title: target.title,
      page: target.page || 1,
      entry: { file: target.file, srcFile: target.srcFile },
      lectureId: ctx.lecture.id,
      partId: ctx.part.id
    };
    const list = state.recent.filter((r) => !(r.title === item.title && r.part === item.part));
    list.unshift(item);
    state.recent = list.slice(0, 12);
    Store.set(RECENT_KEY, state.recent);
  }

  function previewSheet(ctx, target, url) {
    XZ.Sheet.open(
      '<h3 class="sheet__title">' + escapeHtml(target.title) + '</h3>' +
      '<p class="sheet__text">' + escapeHtml(ctx.lecture.name + ' · ' + ctx.part.name + ' · 第 ' + (target.page || 1) + ' 页') + '</p>' +
      '<div class="pdf-frame"><iframe src="' + escapeHtml(url) + '" title="讲义预览" loading="lazy"></iframe></div>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="open-tab">' + icon('external', 'ico--sm') + '新标签打开</button>' +
        '<button class="btn btn--block btn--primary" data-act="close-sheet">完成</button>' +
      '</div>',
      {
        onMount(panel) {
          panel.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.dataset.act === 'open-tab') XZ.openUrl(url);
            if (b.dataset.act === 'close-sheet') XZ.Sheet.close();
          });
        }
      }
    );
  }

  /* ======================= 渲染 ======================= */
  function render() {
    initState();
    const l = lecture();
    const entries = (l && index.byLecture[l.id]) || [];
    const partCount = parts().length;

    return '' +
      pageHead({
        title: '讲义阅读',
        icon: 'reader',
        actions:
          '<button class="icon-btn" data-act="pdf-settings" title="讲义在线源" aria-label="讲义在线源">' + icon('settings') + '</button>',
        sub: (l ? escapeHtml(l.name) : '讲义') + ' · ' + partCount + ' 个科目 · ' + entries.length + ' 个条目',
        full: true
      }) +

      '<div class="stack">' +
        (index.lectures.length > 1
          ? '<div class="segmented" id="lectureSeg" role="tablist">' +
              index.lectures.map((x) =>
                '<button class="segmented__btn' + (x.id === state.lectureId ? ' is-active' : '') + '" data-lecture="' + x.id + '">' +
                escapeHtml(x.name) + '</button>').join('') +
            '</div>'
          : '') +

        '<div class="card card--pad" id="readerToolbar">' +
          '<div class="search" id="readerSearch">' +
            icon('search') +
            '<input class="input" type="search" placeholder="搜索章 / 节标题…" value="' + escapeHtml(state.query) + '" autocomplete="off">' +
            '<button class="search__clear" data-act="reader-clear" aria-label="清除">' + icon('close', 'ico--sm') + '</button>' +
          '</div>' +
          '<div class="part-chips mt-2" id="partChips">' + partChipsHtml() + '</div>' +
        '</div>' +

        '<div id="readerBody">' + bodyHtml() + '</div>' +

        (state.recent.length && !state.query
          ? '<section class="card card--pad">' +
              '<div class="card__head"><h2 class="card__title">' + icon('clock', 'ico--sm') + '最近打开</h2>' +
              '<button class="btn btn--sm btn--ghost" data-act="clear-recent">清空</button></div>' +
              '<div class="wrap-flex">' + state.recent.slice(0, 6).map((r) =>
                '<button class="recent-chip" data-recent="' + escapeHtml(encodeURIComponent(JSON.stringify(r))) + '">' +
                  '<span class="recent-chip__title">' + escapeHtml(r.title) + '</span>' +
                  '<span class="recent-chip__meta">' + escapeHtml(r.part) + ' · P' + r.page + '</span>' +
                '</button>').join('') + '</div>' +
            '</section>'
          : '') +
      '</div>';
  }

  function partChipsHtml() {
    return parts().map((p) => {
      const active = p.id === state.partId;
      const chCount = (p.chapters || []).length;
      return '<button class="part-chip' + (active ? ' is-active' : '') + '" data-part="' + p.id + '">' +
        '<span>' + escapeHtml(p.name) + '</span>' +
        '<i class="num">' + chCount + '章</i>' +
      '</button>';
    }).join('');
  }

  function bodyHtml() {
    const q = state.query.trim().toLowerCase();
    if (q) return searchResultHtml(q);

    const p = currentPart();
    if (!p) return '<div class="card"><div class="empty"><div class="empty__title">没有讲义数据</div></div></div>';

    const chapters = p.chapters || [];
    if (!chapters.length) return '<div class="card"><div class="empty"><div class="empty__title">这个科目暂无章节</div></div></div>';

    return '<div class="stack stack--sm">' + chapters.map((ch, i) => {
      const key = p.id + '::' + i;
      const open = state.openChapters[key] !== undefined ? state.openChapters[key] : false;
      const secs = ch.sections || [];
      return '<section class="card chapter' + (open ? '' : ' is-collapsed') + '" data-chkey="' + key + '">' +
        '<button class="chapter__head" data-act="toggle-chapter">' +
          '<span class="chapter__caret">' + icon('down', 'ico--sm') + '</span>' +
          '<span class="chapter__main">' +
            '<span class="chapter__title">' + escapeHtml(ch.title) + '</span>' +
            '<span class="chapter__meta"><span class="num">' + (secs.length ? secs.length + ' 节' : '整章') + '</span></span>' +
          '</span>' +
          '<span class="pnum" data-act="open-chapter">P' + (ch.page || 1) + '</span>' +
        '</button>' +
        '<div class="chapter__body">' +
          (secs.length ? secs.map((s) => '<div class="sec-row">' +
              '<button class="sec-row__main" data-act="open-sec">' +
                '<span class="sec-row__title">' + escapeHtml(s.title) + '</span>' +
                '<span class="sec-row__page num">P' + (s.page || 1) + '</span>' +
              '</button>' +
            '</div>').join('')
            : '<div class="sec-row"><button class="sec-row__main" data-act="open-chapter">' +
                '<span class="sec-row__title text-muted">打开整章</span>' +
                '<span class="sec-row__page num">P' + (ch.page || 1) + '</span></button></div>') +
        '</div>' +
      '</section>';
    }).join('') + '</div>';
  }

  function searchResultHtml(q) {
    const l = lecture();
    const pool = (l && index.byLecture[l.id]) || [];
    const hits = pool.filter((x) => {
      const t = (x.section ? x.section.title : x.chapter.title) || '';
      const c = x.chapter.title || '';
      return t.toLowerCase().indexOf(q) >= 0 || c.toLowerCase().indexOf(q) >= 0;
    }).slice(0, 60);

    if (!hits.length) {
      return '<div class="card"><div class="empty">' +
        '<div class="empty__icon">' + icon('search', 'ico--lg') + '</div>' +
        '<div class="empty__title">没有找到「' + escapeHtml(state.query) + '」</div>' +
        '<div class="empty__text">试试更短的关键词</div></div></div>';
    }

    return '<section class="card card--pad">' +
      '<div class="card__head"><h2 class="card__title">' + icon('search', 'ico--sm') + '搜索结果</h2>' +
      '<span class="card__hint">' + hits.length + ' 条</span></div>' +
      '<div class="list">' + hits.map((x) => {
        const t = x.section ? x.section.title : x.chapter.title;
        const sub = x.part.name + ' · ' + x.chapter.title + (x.section ? '' : '（整章）');
        return '<button class="row row--btn" data-hit="' + escapeHtml(encodeURIComponent(pool.indexOf(x))) + '">' +
          '<span class="row__main">' +
            '<span class="row__title">' + hl(t, q) + '</span>' +
            '<span class="row__sub">' + hl(sub, q) + '</span>' +
          '</span>' +
          '<span class="row__side"><span class="pnum">P' + ((x.section || x.chapter).page || 1) + '</span>' + icon('right', 'ico--sm') + '</span>' +
        '</button>';
      }).join('') + '</div></section>';
  }

  function hl(text, q) {
    const raw = escapeHtml(text);
    if (!q) return raw;
    const safeQ = escapeHtml(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try { return raw.replace(new RegExp('(' + safeQ + ')', 'gi'), '<mark class="hl">$1</mark>'); }
    catch (e) { return raw; }
  }

  /* ======================= PDF 源设置（手机端只有在线源） ======================= */
  const ONLINE_SOURCES = [
    { name: '官方在线站点', url: 'https://lulu3103.github.io/306-mini-book/' },
    { name: 'GitHub Pages 镜像', url: 'https://lulu3103.github.io/306-mini-book/' }
  ];

  function pdfSettingsSheet() {
    const cur = Settings.get('pdfBase', '');
    const options = ONLINE_SOURCES.map((s) =>
      '<button class="set-row set-row--btn' + (String(cur).replace(/\/+$/, '') + '/' === s.url ? ' is-active' : '') + '" data-pick="' + escapeHtml(s.url) + '">' +
        '<span class="set-row__icon">' + icon('cloud', 'ico--sm') + '</span>' +
        '<span class="set-row__main">' +
          '<span class="set-row__title">' + escapeHtml(s.name) + '</span>' +
          '<span class="set-row__sub nowrap">' + escapeHtml(s.url) + '</span>' +
        '</span>' +
        icon('right', 'ico--sm') +
      '</button>').join('');

    XZ.Sheet.open(
      '<h3 class="sheet__title">讲义在线源</h3>' +
      '<p class="sheet__text">手机端讲义全部从在线站点加载，选一个可用的源即可。</p>' +
      '<div class="stack stack--sm mt-2">' + options + '</div>' +
      '<label class="field mt-2"><span class="field__label">自定义在线地址（可选）</span>' +
        '<input class="input" id="pdfBaseInput" type="url" value="' + escapeHtml(cur) + '" placeholder="https://…/">' +
      '</label>' +
      '<div class="hint-box mt-2">' + icon('info', 'ico--sm') +
        '<span>地址需以 <code>/</code> 结尾。分块路径形如 <code>pdf/chunks/xxx.pdf</code>，会拼在前缀之后。</span>' +
      '</div>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="cancel">取消</button>' +
        '<button class="btn btn--block btn--primary" data-act="save">保存</button>' +
      '</div>',
      {
        onMount(panel) {
          panel.addEventListener('click', (e) => {
            const pick = e.target.closest('[data-pick]');
            if (pick) {
              $('#pdfBaseInput', panel).value = pick.dataset.pick;
              $$('[data-pick]', panel).forEach((b) => b.classList.toggle('is-active', b === pick));
              return;
            }
            const act = e.target.closest('[data-act]');
            if (!act) return;
            if (act.dataset.act === 'cancel') { XZ.Sheet.close(); return; }
            if (act.dataset.act === 'save') {
              let v = String($('#pdfBaseInput', panel).value || '').trim();
              if (v && !/^https?:\/\//i.test(v)) { Toast.show('地址需要以 http:// 或 https:// 开头', 'bad'); return; }
              if (v && !/\/$/.test(v)) v += '/';
              Settings.patch({ pdfBase: v });
              XZ.Sheet.close();
              Toast.show('已保存在线源', 'ok');
              global.App.refresh();
            }
          });
        }
      }
    );
  }

  /* ======================= 挂载 ======================= */
  function mount(root, app) {
    const search = $('#readerSearch', root);
    if (search) {
      const input = $('input', search);
      const sync = () => search.classList.toggle('has-value', !!input.value);
      sync();
      input.addEventListener('input', XZ.debounce(() => {
        state.query = input.value;
        sync();
        $('#readerBody', root).innerHTML = bodyHtml();
      }, 160));
    }

    root.addEventListener('click', (e) => {
      const lecBtn = e.target.closest('[data-lecture]');
      if (lecBtn) {
        state.lectureId = lecBtn.dataset.lecture;
        state.partId = null;
        state.openChapters = {};
        Settings.patch({ board: { lastLecture: state.lectureId } });
        app.refresh();
        return;
      }

      const partBtn = e.target.closest('[data-part]');
      if (partBtn) {
        state.partId = partBtn.dataset.part;
        state.openChapters = {};
        $$('.part-chip', root).forEach((b) => b.classList.toggle('is-active', b === partBtn));
        $('#readerBody', root).innerHTML = bodyHtml();
        return;
      }

      const recentBtn = e.target.closest('[data-recent]');
      if (recentBtn) {
        try {
          const r = JSON.parse(decodeURIComponent(recentBtn.dataset.recent));
          const url = pageUrl(r.entry, r.page);
          if (!url) { Toast.show('请先配置 PDF 源', 'bad'); return; }
          XZ.openUrl(url);
        } catch (err) {}
        return;
      }

      const hit = e.target.closest('[data-hit]');
      if (hit) {
        const l = lecture();
        const pool = (l && index.byLecture[l.id]) || [];
        const ctx = pool[Number(hit.dataset.hit)];
        if (ctx) openEntry(ctx, {});
        return;
      }

      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.dataset.act;

      if (name === 'reader-clear') { state.query = ''; app.refresh(); return; }
      if (name === 'pdf-settings') { pdfSettingsSheet(); return; }
      if (name === 'clear-recent') { state.recent = []; Store.set(RECENT_KEY, []); app.refresh(); return; }

      if (name === 'toggle-chapter') {
        const sec = act.closest('[data-chkey]');
        const key = sec.dataset.chkey;
        const nowOpen = sec.classList.contains('is-collapsed');
        state.openChapters[key] = nowOpen;
        sec.classList.toggle('is-collapsed', !nowOpen);
        act.setAttribute('aria-expanded', String(nowOpen));
        return;
      }

      if (name === 'open-chapter') {
        e.stopPropagation();
        const sec = act.closest('[data-chkey]');
        const p = currentPart();
        const i = Number(sec.dataset.chkey.split('::')[1]);
        const ch = (p.chapters || [])[i];
        if (ch) openEntry({ lecture: lecture(), part: p, chapter: ch, section: null }, {});
        return;
      }

      if (name === 'open-sec') {
        const sec = act.closest('[data-chkey]');
        const p = currentPart();
        const i = Number(sec.dataset.chkey.split('::')[1]);
        const ch = (p.chapters || [])[i];
        if (!ch) return;
        const secIdx = Array.from(sec.querySelectorAll('.sec-row')).indexOf(act.closest('.sec-row'));
        const s = (ch.sections || [])[secIdx];
        if (s) openEntry({ lecture: lecture(), part: p, chapter: ch, section: s }, {});
        return;
      }
    });
  }

  /* ======================= 供看板调用 ======================= */
  const SET_TO_LECTURE = { xizong: 'xizong', kuangbei: 'kuangbei' };
  const SUBJECT_NAME_MAP = {
    physiology: '生理', pathology: '病理', internal: '内科', neike: '内科',
    surgery: '外科', waike: '外科', biochem: '生化', shenghua: '生化',
    'kb-neike': '内科', 'kb-waike': '外科', 'kb-jichu': '基础'
  };

  function openAt(setKey, subjectId, page) {
    const lectureId = SET_TO_LECTURE[setKey] || 'xizong';
    const lec = TOC.lectures[lectureId];
    if (!lec) { Toast.show('没有找到对应讲义', 'bad'); return; }

    const wantName = SUBJECT_NAME_MAP[subjectId] || '';
    let part = null;
    if (wantName) {
      part = (lec.parts || []).find((x) => x.name.indexOf(wantName) >= 0) ||
             (lec.parts || []).find((x) => x.id === subjectId);
    }
    if (!part) part = (lec.parts || [])[0];
    if (!part) { Toast.show('没有找到对应讲义', 'bad'); return; }

    /* 找页码最接近的条目 */
    let best = null, bestDiff = Infinity;
    (part.chapters || []).forEach((ch) => {
      const cands = (ch.sections && ch.sections.length) ? ch.sections : [ch];
      cands.forEach((c) => {
        const d = Math.abs((c.page || 1) - page);
        if (d < bestDiff) {
          bestDiff = d;
          best = { chapter: ch, section: (ch.sections && ch.sections.length) ? c : null };
        }
      });
    });
    if (!best) { Toast.show('没有找到对应页码', 'bad'); return; }

    const url = pageUrl(best.section || best.chapter, page);
    if (!url) { Toast.show('请先在设置里配置讲义 PDF 源地址', 'bad'); return; }
    rememberRecent({ lecture: lec, part: part, chapter: best.chapter, section: best.section }, best.section || best.chapter);
    XZ.openUrl(url);
    Toast.show('已在讲义中定位到 P' + page, 'ok');
  }

  /* ======================= 供转盘随机建议 ======================= */
  function randomSuggestion(opts) {
    const o = opts || {};
    const pool = [];
    index.lectures.forEach((lec) => {
      if (o.lectureId && lec.id !== o.lectureId) return;
      (lec.parts || []).forEach((part) => {
        (part.chapters || []).forEach((ch) => {
          const secs = ch.sections || [];
          if (secs.length) {
            secs.forEach((sec) => pool.push({ lecture: lec, part: part, chapter: ch, section: sec }));
          } else {
            pool.push({ lecture: lec, part: part, chapter: ch, section: null });
          }
        });
      });
    });
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function searchAll(q, limit) {
    const s = String(q || '').trim().toLowerCase();
    if (!s) return [];
    const out = [];
    index.lectures.forEach((lec) => {
      (index.byLecture[lec.id] || []).forEach((x) => {
        const t = (x.section ? x.section.title : x.chapter.title) || '';
        if (t.toLowerCase().indexOf(s) >= 0 && out.length < (limit || 8)) {
          out.push({
            title: t,
            sub: x.lecture.name + ' · ' + x.part.name + ' · P' + ((x.section || x.chapter).page || 1),
            icon: 'book',
            run: () => openEntry(x, {})
          });
        }
      });
    });
    return out;
  }

  global.Reader = {
    render, mount,
    openAt, searchAll, randomSuggestion, pdfBase, pageUrl,
    openEntry, pdfSettingsSheet,
    data: TOC, index,
    setLecture(id) { state.lectureId = id; }
  };
})(window);
