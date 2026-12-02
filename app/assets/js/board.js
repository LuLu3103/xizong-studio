/* ==========================================================================
   进度看板模块
   双讲义（西综 / 狂背）· 章节分组 · 搜索 · 隐藏已完成 · 全部展开收起 · 统计
   ========================================================================== */
(function (global) {
  'use strict';
  const { $, $$, icon, escapeHtml, Store, KEYS, Settings, Toast, pageHead } = global.XZ;

  /* ======================= 讲义数据集 ======================= */
  const DATASETS = {
    xizong: {
      id: 'xizong',
      name: '西综讲义',
      data: global.TASKS_DATA || { subjects: [] }
    },
    kuangbei: {
      id: 'kuangbei',
      name: '狂背讲义',
      data: global.TASKS_KB || { subjects: [] }
    }
  };

  /* 每个数据集独立索引 */
  const INDEXES = {};
  Object.keys(DATASETS).forEach((k) => {
    const ds = DATASETS[k];
    const bySubject = {};
    const itemMap = new Map();
    let total = 0;
    (ds.data.subjects || []).forEach((s) => {
      let count = 0;
      (s.chapters || []).forEach((c) => {
        (c.items || []).forEach((it) => {
          itemMap.set(it.id, { item: it, chapter: c, subject: s, set: k });
          count++;
          total++;
        });
      });
      bySubject[s.id] = { subject: s, count: count };
    });
    INDEXES[k] = { bySubject: bySubject, itemMap: itemMap, total: total };
  });

  /* ======================= 完成状态 ======================= */
  function getDone() {
    const d = Store.get(KEYS.done, {});
    return d && typeof d === 'object' ? d : {};
  }

  function setDone(id, on) {
    const d = getDone();
    if (on) d[id] = 1; else delete d[id];
    Store.set(KEYS.done, d);
    /* 取消勾选要留墓碑，否则下次同步会被云端旧数据复活 */
    if (!on) { try { global.XZ.Cloud.markDeleted('board', id); } catch (e) {} }
    global.XZ.Cloud.queueSave('board', Object.keys(d));
    return d;
  }

  /* ======================= 状态 ======================= */
  const state = {
    setId: null,
    subjectId: null,
    query: '',
    hideDone: false,
    collapsed: {}
  };

  function initState() {
    if (!state.setId) {
      state.setId = Settings.get('board.lastSet', 'xizong');
      if (!DATASETS[state.setId]) state.setId = 'xizong';
    }
    const subs = DATASETS[state.setId].data.subjects || [];
    if (!state.subjectId || !INDEXES[state.setId].bySubject[state.subjectId]) {
      const saved = Settings.get('board.lastSubject', null);
      state.subjectId = (saved && INDEXES[state.setId].bySubject[saved]) ? saved : (subs[0] && subs[0].id);
    }
    state.hideDone = !!Settings.get('board.hideDone', false);
  }

  function currentSet() { initState(); return DATASETS[state.setId]; }
  function currentIndex() { initState(); return INDEXES[state.setId]; }
  function currentSubject() {
    return (currentIndex().bySubject[state.subjectId] || {}).subject || (currentSet().data.subjects || [])[0];
  }

  /* ======================= 统计 ======================= */
  function doneCountOf(setKey, subject) {
    const d = getDone();
    let n = 0;
    (subject.chapters || []).forEach((c) => (c.items || []).forEach((it) => { if (d[it.id]) n++; }));
    return n;
  }

  function doneTotalOf(setKey) {
    const d = getDone();
    let n = 0;
    INDEXES[setKey].itemMap.forEach((v, k) => { if (d[k]) n++; });
    return n;
  }

  function percentOf(setKey, subject) {
    const meta = INDEXES[setKey].bySubject[subject.id];
    if (!meta || !meta.count) return 0;
    return Math.round((doneCountOf(setKey, subject) / meta.count) * 100);
  }

  function doneCount(subject) { initState(); return doneCountOf(state.setId, subject); }
  function totalCount() { initState(); return currentIndex().total; }
  function totalCountOf(setKey) { return (INDEXES[setKey] || { total: 0 }).total; }
  function doneTotal() { initState(); return doneTotalOf(state.setId); }
  function subjectPercent(subject) { initState(); return percentOf(state.setId, subject); }

  function grandTotal() {
    let t = 0;
    Object.keys(INDEXES).forEach((k) => { t += INDEXES[k].total; });
    return t;
  }
  function grandDone() {
    let n = 0;
    Object.keys(INDEXES).forEach((k) => { n += doneTotalOf(k); });
    return n;
  }

  /* ======================= 渲染 ======================= */
  function render() {
    initState();
    const idx = currentIndex();
    const total = idx.total;
    const done = doneTotalOf(state.setId);
    const pct = total ? Math.round((done / total) * 100) : 0;

    return '' +
      pageHead({
        title: '进度看板',
        icon: 'board',
        actions:
          '<button class="icon-btn" data-act="expand-all" title="全部展开" aria-label="全部展开">' + icon('down') + '</button>' +
          '<button class="icon-btn" data-act="collapse-all" title="全部收起" aria-label="全部收起">' + icon('up') + '</button>' +
          '<button class="icon-btn" data-act="stats" title="统计面板" aria-label="统计面板">' + icon('chart') + '</button>',
        sub: escapeHtml(currentSet().name) + ' · ' + total + ' 个任务 · 已完成 ' + done + ' · ' + pct + '%',
        full: true
      }) +

      '<div class="stack">' +
        '<div class="set-switch" role="tablist" aria-label="选择讲义">' +
          Object.keys(DATASETS).map((k) => {
            const ds = DATASETS[k];
            const dt = doneTotalOf(k);
            const tt = INDEXES[k].total;
            const pp = tt ? Math.round((dt / tt) * 100) : 0;
            return '<button class="set-card' + (k === state.setId ? ' is-active' : '') + '" data-set="' + k + '" role="tab" aria-selected="' + (k === state.setId) + '">' +
              '<span class="set-card__top">' +
                '<span class="set-card__name">' + escapeHtml(ds.name) + '</span>' +
                '<span class="set-card__pct num">' + pp + '<i>%</i></span>' +
              '</span>' +
              '<span class="set-card__bar"><span class="set-card__fill" style="width:' + pp + '%"></span></span>' +
              '<span class="set-card__meta num">' + dt + ' / ' + tt + ' 任务</span>' +
            '</button>';
          }).join('') +
        '</div>' +

        '<div class="board-subjects" id="subjectNav"></div>' +

        '<div class="card card--pad board-toolbar">' +
          '<div class="search" id="boardSearch">' +
            icon('search') +
            '<input class="input" type="search" placeholder="搜索任务名称…" value="' + escapeHtml(state.query) + '" autocomplete="off">' +
            '<button class="search__clear" data-act="clear-search" aria-label="清除">' + icon('close', 'ico--sm') + '</button>' +
          '</div>' +
          '<button class="filter-chip" data-act="toggle-hide" aria-pressed="' + (state.hideDone ? 'true' : 'false') + '">' +
            icon('filter', 'ico--sm') + '<span>隐藏已完成</span>' +
          '</button>' +
        '</div>' +

        '<div id="boardChapters"></div>' +
      '</div>';
  }

  function subjectNavHtml() {
    const idx = currentIndex();
    return (currentSet().data.subjects || []).map((s) => {
      const p = percentOf(state.setId, s);
      const active = s.id === state.subjectId;
      return '<button class="subject-chip' + (active ? ' is-active' : '') + '" data-subject="' + s.id + '" role="tab" aria-selected="' + active + '">' +
        '<span class="subject-chip__name">' + escapeHtml(s.name) + '</span>' +
        '<span class="subject-chip__meta"><b class="num">' + p + '</b><i>%</i></span>' +
        '<span class="subject-chip__bar"><span class="subject-chip__fill" style="width:' + p + '%"></span></span>' +
      '</button>';
    }).join('');
  }

  function chaptersHtml() {
    const subject = currentSubject();
    if (!subject) return '';
    const done = getDone();
    const q = state.query.trim().toLowerCase();
    const hide = state.hideDone;

    const groups = [];
    (subject.chapters || []).forEach((ch) => {
      let items = ch.items || [];
      if (q) items = items.filter((it) => it.name.toLowerCase().indexOf(q) >= 0);
      if (hide) items = items.filter((it) => !done[it.id]);
      if (!items.length) return;
      const chDone = (ch.items || []).filter((it) => done[it.id]).length;
      groups.push({ ch: ch, items: items, done: chDone, total: (ch.items || []).length });
    });

    if (!groups.length) {
      return '<div class="card"><div class="empty">' +
        '<div class="empty__icon">' + icon(q ? 'search' : 'check', 'ico--lg') + '</div>' +
        '<div class="empty__title">' + (q ? '没有匹配的任务' : '这个学科已经全部完成') + '</div>' +
        '<div class="empty__text">' + (q ? '换个关键词试试' : '这个学科的任务都勾完啦') + '</div>' +
        '</div></div>';
    }

    return '<div class="stack stack--sm">' + groups.map((g) => {
      const isCollapsed = !!state.collapsed[g.ch.id] && !q;
      const pct = g.total ? Math.round((g.done / g.total) * 100) : 0;
      const allDone = g.done === g.total;
      return '<section class="card chapter' + (isCollapsed ? ' is-collapsed' : '') + '" data-chapter="' + g.ch.id + '">' +
        '<button class="chapter__head" data-act="toggle-chapter" aria-expanded="' + (!isCollapsed) + '">' +
          '<span class="chapter__caret">' + icon('down', 'ico--sm') + '</span>' +
          '<span class="chapter__main">' +
            '<span class="chapter__title">' + escapeHtml(g.ch.name) + '</span>' +
            '<span class="chapter__meta">' +
              '<span class="num">' + g.done + '/' + g.total + '</span>' +
              (allDone ? '<span class="badge badge--ok">完成</span>' : '') +
            '</span>' +
          '</span>' +
          '<span class="chapter__bar bar bar--sm"><span class="bar__fill' + (allDone ? ' bar__fill--ok' : '') + '" style="width:' + pct + '%"></span></span>' +
        '</button>' +
        '<div class="chapter__body">' + g.items.map((it) => taskRow(it, done)).join('') + '</div>' +
      '</section>';
    }).join('') + '</div>';
  }

  function taskRow(it, done) {
    const on = !!done[it.id];
    const kindLabel = it.kind === 'plus' ? '串讲' : (it.kind === 'chapter' ? '整章' : '');
    return '<div class="task' + (on ? ' is-done' : '') + '" data-task="' + it.id + '">' +
      '<button class="check' + (on ? ' is-on' : '') + '" data-act="toggle-task" role="checkbox" aria-checked="' + on + '" aria-label="标记完成">' +
        '<svg viewBox="0 0 24 24">' + '<path d="M4.5 12.5l5 5L20 6.5"/>' + '</svg>' +
      '</button>' +
      '<span class="task__name" data-act="toggle-task">' + escapeHtml(it.name) + '</span>' +
      (kindLabel ? '<span class="badge badge--muted">' + kindLabel + '</span>' : '') +
      '<button class="pnum" data-act="goto-page" data-page="' + (it.page || 1) + '" title="打开讲义第 ' + (it.page || 1) + ' 页">P' + (it.page || 1) + '</button>' +
    '</div>';
  }

  /* ======================= 全部展开 / 收起 ======================= */
  function expandAll() {
    const subject = currentSubject();
    if (!subject) return;
    state.collapsed = {};
    (subject.chapters || []).forEach((c) => { state.collapsed[c.id] = false; });
  }

  function collapseAll() {
    const subject = currentSubject();
    if (!subject) return;
    (subject.chapters || []).forEach((c) => { state.collapsed[c.id] = true; });
  }

  /* ======================= 统计面板 ======================= */
  function statsSheet() {
    const total = grandTotal();
    const done = grandDone();
    const pct = total ? Math.round((done / total) * 100) : 0;

    const setBlocks = Object.keys(DATASETS).map((k) => {
      const ds = DATASETS[k];
      const idx = INDEXES[k];
      const dt = doneTotalOf(k);
      const pp = idx.total ? Math.round((dt / idx.total) * 100) : 0;
      const rows = (ds.data.subjects || []).map((s) => {
        const meta = idx.bySubject[s.id];
        const p = percentOf(k, s);
        const dn = doneCountOf(k, s);
        return '<button class="stat-line" data-jump-set="' + k + '" data-jump="' + s.id + '">' +
          '<span class="stat-line__name">' + escapeHtml(s.name) + '</span>' +
          '<span class="stat-line__bar bar bar--sm"><span class="bar__fill" style="width:' + p + '%"></span></span>' +
          '<span class="stat-line__val num">' + dn + '<i>/' + meta.count + '</i></span>' +
        '</button>';
      }).join('');
      return '<div class="stat-set">' +
        '<div class="stat-set__head">' +
          '<span class="stat-set__name">' + escapeHtml(ds.name) + '</span>' +
          '<span class="stat-set__pct num">' + pp + '%<i> · ' + dt + '/' + idx.total + '</i></span>' +
        '</div>' +
        '<div class="stack stack--sm">' + rows + '</div>' +
      '</div>';
    }).join('');

    const cloudStatus = global.XZ.Cloud.status();
    const cloudText = { off: '未启用', idle: '待同步', syncing: '同步中', synced: '已同步', error: '同步失败' }[cloudStatus] || '未启用';

    global.XZ.Sheet.open(
      '<h3 class="sheet__title">学习统计</h3>' +
      '<div class="stats-hero">' +
        '<div class="stats-hero__ring">' + global.XZ.ringSvg(pct, 118, 11, { gradId: 'heroRing' }) +
          '<div class="stats-hero__center"><b class="num">' + pct + '</b><i>%</i></div>' +
        '</div>' +
        '<div class="stats-hero__side">' +
          '<div class="stat"><div class="stat__num num">' + done + '</div><div class="stat__label">已完成</div></div>' +
          '<div class="stat"><div class="stat__num num">' + (total - done) + '</div><div class="stat__label">剩余</div></div>' +
          '<div class="stat"><div class="stat__num num">' + total + '</div><div class="stat__label">总任务</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="divider"></div>' +
      setBlocks +
      '<div class="divider"></div>' +
      '<div class="row-flex row-flex--between text-sm text-muted">' +
        '<span>云同步</span><span>' + cloudText + '</span>' +
      '</div>',
      {
        onMount(panel) {
          panel.addEventListener('click', (e) => {
            const b = e.target.closest('[data-jump]');
            if (!b) return;
            state.setId = b.dataset.jumpSet;
            state.subjectId = b.dataset.jump;
            Settings.patch({ board: { lastSet: state.setId, lastSubject: state.subjectId } });
            global.XZ.Sheet.close();
            global.App.refresh();
          });
        }
      }
    );
  }

  /* ======================= 挂载 ======================= */
  function mount(root, app) {
    const nav = $('#subjectNav', root);
    if (nav) nav.innerHTML = subjectNavHtml();

    const chapters = $('#boardChapters', root);
    if (chapters) chapters.innerHTML = chaptersHtml();

    const search = $('#boardSearch', root);
    if (search) {
      const input = $('input', search);
      const sync = () => search.classList.toggle('has-value', !!input.value);
      sync();
      input.addEventListener('input', global.XZ.debounce(() => {
        state.query = input.value;
        sync();
        $('#boardChapters', root).innerHTML = chaptersHtml();
      }, 140));
    }

    root.addEventListener('click', (e) => {
      const setBtn = e.target.closest('[data-set]');
      if (setBtn) {
        state.setId = setBtn.dataset.set;
        state.subjectId = null;
        state.collapsed = {};
        Settings.patch({ board: { lastSet: state.setId } });
        app.refresh();
        return;
      }

      const subjBtn = e.target.closest('[data-subject]');
      if (subjBtn) {
        state.subjectId = subjBtn.dataset.subject;
        state.collapsed = {};
        Settings.patch({ board: { lastSubject: state.subjectId } });
        app.refresh();
        return;
      }

      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.dataset.act;

      if (name === 'clear-search') { state.query = ''; app.refresh(); return; }

      if (name === 'toggle-hide') {
        state.hideDone = !state.hideDone;
        Settings.patch({ board: { hideDone: state.hideDone } });
        app.refresh();
        return;
      }

      if (name === 'stats') { statsSheet(); return; }

      if (name === 'expand-all') {
        expandAll();
        const body = $('#boardChapters', root);
        if (body) body.innerHTML = chaptersHtml();
        Toast.show('已全部展开');
        return;
      }

      if (name === 'collapse-all') {
        collapseAll();
        const body = $('#boardChapters', root);
        if (body) body.innerHTML = chaptersHtml();
        Toast.show('已全部收起');
        return;
      }

      if (name === 'toggle-chapter') {
        const sec = act.closest('[data-chapter]');
        const id = sec.dataset.chapter;
        const nowCollapsed = !sec.classList.contains('is-collapsed');
        state.collapsed[id] = nowCollapsed;
        sec.classList.toggle('is-collapsed', nowCollapsed);
        act.setAttribute('aria-expanded', String(!nowCollapsed));
        return;
      }

      if (name === 'toggle-task') {
        const row = act.closest('[data-task]');
        const id = row.dataset.task;
        const done = getDone();
        const on = !done[id];
        setDone(id, on);
        row.classList.toggle('is-done', on);
        const check = $('.check', row);
        if (check) {
          check.classList.toggle('is-on', on);
          check.setAttribute('aria-checked', String(on));
        }
        updateSubjectNav(root);
        updateHeaderCount(root);
        const sec = row.closest('[data-chapter]');
        if (sec) updateChapterMeta(sec);
        if (state.hideDone && on) {
          row.style.transition = 'opacity 180ms, transform 180ms';
          row.style.opacity = '0';
          row.style.transform = 'translateX(8px)';
          setTimeout(() => {
            row.remove();
            const body = $('#boardChapters', root);
            if (body && !$('.task', body)) body.innerHTML = chaptersHtml();
          }, 190);
        }
        return;
      }

      if (name === 'goto-page') {
        const page = Number(act.dataset.page) || 1;
        app.openReaderAt(state.setId, state.subjectId, page);
        return;
      }
    });
  }

  function updateSubjectNav(root) {
    const nav = $('#subjectNav', root);
    if (nav) nav.innerHTML = subjectNavHtml();
  }

  function updateHeaderCount(root) {
    const sub = $('.page-head__sub', root);
    if (!sub) return;
    const total = currentIndex().total;
    const done = doneTotalOf(state.setId);
    sub.textContent = currentSet().name + ' · ' + total + ' 个任务 · 已完成 ' + done + ' · ' +
      (total ? Math.round((done / total) * 100) : 0) + '%';
    $$('.set-card', root).forEach((c) => {
      const k = c.dataset.set;
      const dt = doneTotalOf(k);
      const tt = INDEXES[k].total;
      const pp = tt ? Math.round((dt / tt) * 100) : 0;
      const pctEl = $('.set-card__pct', c);
      if (pctEl) pctEl.innerHTML = pp + '<i>%</i>';
      const fill = $('.set-card__fill', c);
      if (fill) fill.style.width = pp + '%';
      const meta = $('.set-card__meta', c);
      if (meta) meta.textContent = dt + ' / ' + tt + ' 任务';
    });
  }

  function updateChapterMeta(sec) {
    const id = sec.dataset.chapter;
    const subject = currentSubject();
    const ch = (subject.chapters || []).find((c) => c.id === id);
    if (!ch) return;
    const done = getDone();
    const dn = (ch.items || []).filter((it) => done[it.id]).length;
    const total = (ch.items || []).length;
    const pct = total ? Math.round((dn / total) * 100) : 0;
    const meta = $('.chapter__meta', sec);
    if (meta) {
      meta.innerHTML = '<span class="num">' + dn + '/' + total + '</span>' +
        (dn === total ? '<span class="badge badge--ok">完成</span>' : '');
    }
    const fill = $('.chapter__bar .bar__fill', sec);
    if (fill) {
      fill.style.width = pct + '%';
      fill.classList.toggle('bar__fill--ok', dn === total);
    }
  }

  global.Board = {
    render, mount,
    state,
    DATASETS, INDEXES,
    get data() { return currentSet().data; },
    get index() { return currentIndex(); },
    getDone, setDone,
    doneCount, doneTotal, totalCount, subjectPercent,
    doneCountOf, doneTotalOf, percentOf, grandTotal, grandDone, totalCountOf,
    statsSheet, openStats: statsSheet,
    expandAll, collapseAll
  };
})(window);
