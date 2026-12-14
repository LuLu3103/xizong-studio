/* ==========================================================================
   应用外壳
   路由 / Tab 栏 / 今日仪表盘 / 全局命令面板 / 快捷键
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Store, KEYS, Settings, Toast, brandMark, pageHead } = XZ;

  const ROUTES = ['today', 'board', 'mnemonic', 'reader', 'writing', 'settings'];
  const TABS = [
    { id: 'today', label: '今日', icon: 'today' },
    { id: 'board', label: '看板', icon: 'board' },
    { id: 'mnemonic', label: '口诀', icon: 'mnemonic' },
    { id: 'reader', label: '讲义', icon: 'reader' },
    { id: 'writing', label: '作文', icon: 'writing' },
    { id: 'settings', label: '设置', icon: 'settings' }
  ];

  /* ======================= 今日仪表盘 ======================= */
  function renderToday() {
    const total = global.Board.grandTotal();
    const done = global.Board.grandDone();
    const pct = total ? Math.round((done / total) * 100) : 0;
    const mn = global.Mnemonic ? global.Mnemonic.stats() : { today: 0, streak: 0, mastered: 0, favs: 0, days: 0 };
    const mnTotal = (global.Mnemonic && global.Mnemonic.total && global.Mnemonic.total()) || 0;
    const mnTotalLabel = mnTotal ? mnTotal : 2189;

    /* 云同步轻提示：失败时才出现，可点重试 */
    const cloudOn = XZ.Cloud.ready();
    const cloudSt = XZ.Cloud.status();
    const cloudBar = (cloudOn && cloudSt !== 'synced' && XZ.Cloud.error())
      ? '<button class="sync-bar sync-bar--bad" data-act="cloud-retry">' +
          icon('cloud', 'ico--sm') +
          '<span class="sync-bar__main">' + escapeHtml(XZ.Cloud.error() || '云同步失败') + '</span>' +
          '<span class="sync-bar__act">重试</span>' +
        '</button>'
      : '';

    /* 两套讲义进度 */
    const setBars = Object.keys(global.Board.DATASETS).map((k) => {
      const ds = global.Board.DATASETS[k];
      const idx = global.Board.INDEXES[k];
      const dn = global.Board.doneTotalOf(k);
      const p = idx.total ? Math.round((dn / idx.total) * 100) : 0;
      return '<button class="subj-line" data-goto-set="' + k + '">' +
        '<span class="subj-line__name">' + escapeHtml(ds.name) + '</span>' +
        '<span class="subj-line__bar bar bar--sm"><span class="bar__fill" style="width:' + p + '%"></span></span>' +
        '<span class="subj-line__val num">' + p + '%</span>' +
      '</button>';
    }).join('');

    /* 口诀抽背入口 + 外部题库入口（取代原来的常用入口） */
    const mnCard =
      '<button class="mn-entry" data-act="go-mnemonic">' +
        '<span class="mn-entry__icon">' + icon('mnemonic', 'ico--lg') + '</span>' +
        '<span class="mn-entry__main">' +
          '<span class="mn-entry__name">口诀抽背</span>' +
          '<span class="mn-entry__desc">内置 ' + mnTotalLabel + ' 条医学口诀 · 先回忆再看</span>' +
        '</span>' +
        '<span class="mn-entry__stats">' +
          '<span class="mn-entry__num num">' + mn.today + '</span>' +
          '<span class="mn-entry__unit">今日</span>' +
        '</span>' +
        '<span class="mn-entry__go">' + icon('right', 'ico--sm') + '</span>' +
      '</button>' +
      '<button class="mn-entry mn-entry--ext" data-act="open-tiku">' +
        '<span class="mn-entry__icon mn-entry__icon--alt">' + icon('book', 'ico--lg') + '</span>' +
        '<span class="mn-entry__main">' +
          '<span class="mn-entry__name">口诀/题库</span>' +
          '<span class="mn-entry__desc">内科 306 题库 · 打开外部题库网站</span>' +
        '</span>' +
        '<span class="mn-entry__go">' + icon('right', 'ico--sm') + '</span>' +
      '</button>';

    return '' +
      pageHead({
        title: '今日',
        icon: 'today',
        actions:
          '<button class="icon-btn" data-act="open-theme" title="外观主题" aria-label="外观主题">' + icon('palette') + '</button>' +
          '<button class="icon-btn" data-act="open-palette" title="全局搜索 ⌘K" aria-label="全局搜索">' + icon('search') + '</button>' +
          '<button class="icon-btn" data-act="share-poster" title="生成分享海报" aria-label="生成分享海报">' + icon('share') + '</button>',
        sub: new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }) + ' · 保持节奏',
        full: true
      }) +

      '<div class="stack">' +

        /* 主进度卡 */
        '<section class="card card--pad hero">' +
          '<div class="hero__ring">' +
            XZ.ringSvg(pct, 132, 12, { gradId: 'todayRing' }) +
            '<div class="hero__center"><b class="num">' + pct + '</b><i>%</i></div>' +
          '</div>' +
          '<div class="hero__side">' +
            '<div class="hero__label">总进度</div>' +
            '<div class="hero__big num">' + done + '<span>/' + total + '</span></div>' +
            '<div class="hero__hint">还剩 ' + (total - done) + ' 个任务</div>' +
            '<div class="row-flex mt-2" style="gap:8px">' +
              '<button class="btn btn--sm btn--primary" data-act="go-board">继续学习</button>' +
              '<button class="btn btn--sm" data-act="share-poster">' + icon('share', 'ico--sm') + '海报</button>' +
            '</div>' +
          '</div>' +
        '</section>' +

        cloudBar +

        /* 口诀抽背 */
        '<section class="card card--pad">' +
          '<div class="card__head">' +
            '<h2 class="card__title">' + icon('mnemonic', 'ico--sm') + '口诀抽背</h2>' +
            '<button class="btn btn--sm btn--ghost" data-act="go-mnemonic">去抽背 ' + icon('right', 'ico--sm') + '</button>' +
          '</div>' +
          mnCard +
          '<div class="mn-mini">' +
            '<div class="mn-mini__item"><b class="num">' + mn.today + '</b><span>今日抽背</span></div>' +
            '<div class="mn-mini__item"><b class="num">' + mn.mastered + '</b><span>已掌握</span></div>' +
            '<div class="mn-mini__item"><b class="num">' + mn.streak + '</b><span>连续天数</span></div>' +
          '</div>' +
        '</section>' +

        /* 两套讲义进度 */
        '<section class="card card--pad mn-lecture">' +
          '<div class="card__head">' +
            '<h2 class="card__title">' + icon('target', 'ico--sm') + '讲义进度</h2>' +
            '<button class="btn btn--sm btn--ghost" data-act="go-board">全部 ' + icon('right', 'ico--sm') + '</button>' +
          '</div>' +
          '<div class="stack stack--sm">' + setBars + '</div>' +
        '</section>' +

      '</div>';
  }

  function mountToday(root, app) {
    root.addEventListener('click', (e) => {
      const subj = e.target.closest('[data-goto-subject]');
      if (subj) {
        global.Board.state.subjectId = subj.dataset.gotoSubject;
        Settings.patch({ board: { lastSubject: subj.dataset.gotoSubject } });
        app.go('board');
        return;
      }

      const setBtn = e.target.closest('[data-goto-set]');
      if (setBtn) {
        global.Board.state.setId = setBtn.dataset.gotoSet;
        global.Board.state.subjectId = null;
        Settings.patch({ board: { lastSet: setBtn.dataset.gotoSet } });
        app.go('board');
        return;
      }

      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.dataset.act;

      if (name === 'cloud-retry') {
        Toast.show('正在重试同步…');
        XZ.Cloud.syncDown().then((r) => {
          Toast.show(r && r.changed ? '已同步云端最新进度' : '同步完成', 'ok');
          app.refresh();
        }).catch((err) => {
          Toast.show(err.message || '同步失败', 'bad');
          app.refresh();
        });
        return;
      }
      if (name === 'go-board') { app.go('board'); return; }
      if (name === 'go-mnemonic') { app.go('mnemonic'); return; }
      if (name === 'open-tiku') { XZ.openUrl('https://rray1228.github.io/neike-306-tiku/'); return; }
      if (name === 'go-reader') { app.go('reader'); return; }
      if (name === 'go-writing') { app.go('writing'); return; }
      if (name === 'open-palette') { Palette.open(); return; }
      if (name === 'open-theme') { global.XZ.Theme.sheet(app); return; }
      if (name === 'open-stats') { global.Board.statsSheet(); return; }
      if (name === 'share-poster') { global.Poster.open(); return; }
      if (name === 'open-export') {
        global.SettingsView.exportBundle();
        return;
      }
    });
  }


  /* ======================= 路由 ======================= */
  const VIEWS = {
    today: { render: renderToday, mount: mountToday },
    board: { render: () => global.Board.render(), mount: (r, a) => global.Board.mount(r, a) },
    mnemonic: { render: () => global.Mnemonic.render(), mount: (r, a) => global.Mnemonic.mount(r, a) },
    reader: { render: () => global.Reader.render(), mount: (r, a) => global.Reader.mount(r, a) },
    writing: { render: () => global.Writing.render(), mount: (r, a) => global.Writing.mount(r, a) },
    settings: { render: () => global.SettingsView.render(), mount: (r, a) => global.SettingsView.mount(r, a) }
  };

  function routeFromHash() {
    const raw = String(location.hash || '').replace(/^#\/?/, '').replace(/\/$/, '');
    return ROUTES.indexOf(raw) >= 0 ? raw : 'today';
  }

  let currentRoute = 'today';
  let lastRoute = '';
  let keepScroll = 0;

  const app = {
    go(route) {
      const next = VIEWS[route] ? route : 'today';
      if (location.hash === '#/' + next) render();
      else location.hash = '#/' + next;
    },
    refresh() {
      keepScroll = window.scrollY;
      render();
      requestAnimationFrame(() => window.scrollTo(0, keepScroll));
    },
    getRoute() { return currentRoute; },
    openReaderAt(setKey, subjectId, page) {
      global.Reader.openAt(setKey, subjectId, page);
    }
  };

  function buildTabbar() {
    const bar = $('#tabbar');
    if (!bar) return;
    bar.innerHTML = TABS.map((t) =>
      '<button class="tab" type="button" data-route="' + t.id + '" aria-label="' + t.label + '">' +
        '<span class="tab__ico">' +
          '<span class="tab__line">' + icon(t.icon) + '</span>' +
          '<span class="tab__fill">' + icon(t.icon, '', true) + '</span>' +
        '</span>' +
        '<span>' + t.label + '</span>' +
      '</button>').join('');
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab');
      if (btn && btn.dataset.route) app.go(btn.dataset.route);
    });
    syncTabIcons(currentRoute);
  }

  /* 选中 Tab 换成实心图标（CSS 控制显隐） */
  function syncTabIcons(route) {
    $$('.tab').forEach((t) => {
      t.classList.toggle('is-active', t.dataset.route === route);
    });
  }

  function render() {
    const route = routeFromHash();
    currentRoute = route;
    const view = VIEWS[route] || VIEWS.today;
    const host = $('#view');
    if (!host) return;

    /* 全新节点，避免旧监听器残留 */
    const root = document.createElement('main');
    root.id = 'view';
    root.className = 'view';
    try {
      root.innerHTML = view.render(app);
    } catch (err) {
      root.innerHTML = '<div class="card card--pad"><div class="empty">' +
        '<div class="empty__icon">' + icon('alert', 'ico--lg') + '</div>' +
        '<div class="empty__title">页面渲染出错</div>' +
        '<div class="empty__text">' + escapeHtml(String(err && err.message || err)) + '</div></div></div>';
      console.error(err);
    }
    host.replaceWith(root);
    try { view.mount(root, app); } catch (err) { console.error(err); }

    const shell = $('#app');
    if (shell) shell.dataset.route = route;
    syncTabIcons(route);

    /* 同一路由内刷新（勾选任务、切换章节）保留滚动位置；切换路由回到顶部 */
    if (route !== lastRoute) {
      window.scrollTo(0, 0);
      lastRoute = route;
    } else {
      window.scrollTo(0, keepScroll);
    }
  }

  /* ======================= 命令面板 ======================= */
  const Palette = {
    cursor: 0,
    results: [],
    open() {
      const wrap = $('#palette');
      if (!wrap) return;
      wrap.hidden = false;
      document.body.style.overflow = 'hidden';
      const input = $('#paletteInput');
      input.value = '';
      Palette.paint('');
      setTimeout(() => input.focus(), 40);
    },
    close() {
      const wrap = $('#palette');
      if (!wrap) return;
      wrap.hidden = true;
      document.body.style.overflow = '';
    },
    isOpen() { const w = $('#palette'); return w && !w.hidden; },
    build() {
      const list = [];
      /* 功能 */
      TABS.forEach((t) => list.push({
        title: t.label, sub: '功能 · 页面跳转', icon: t.icon, group: '功能',
        run: () => app.go(t.id)
      }));
      list.push({ title: '学习统计', sub: '功能 · 查看总进度', icon: 'chart', group: '功能', run: () => global.Board.statsSheet() });
      list.push({ title: '导出全部数据', sub: '功能 · JSON 备份', icon: 'download', group: '功能',
        run: () => { XZ.download('xizong-studio-backup-' + XZ.dateKey() + '.json', JSON.stringify(Store.dump(), null, 2)); Toast.show('已导出', 'ok'); } });
      list.push({ title: '讲义 PDF 源设置', sub: '功能 · 配置加载地址', icon: 'link', group: '功能', run: () => app.go('reader') });
      list.push({ title: '作文批改设置', sub: '功能 · API Key 与模型', icon: 'key', group: '功能', run: () => global.Writing.settingsSheet(app) });
      return list;
    },
    paint(q) {
      const s = String(q || '').trim();
      let items = [];

      if (!s) {
        items = Palette.build().slice(0, 10);
        Palette.renderList(items, '常用');
        return;
      }

      /* 功能匹配 */
      Palette.build().forEach((c) => {
        if ((c.title + c.sub).toLowerCase().indexOf(s.toLowerCase()) >= 0) items.push(c);
      });

      /* 任务匹配 */
      const tasks = [];
      global.Board.index.itemMap.forEach((v, id) => {
        if (v.item.name.toLowerCase().indexOf(s.toLowerCase()) >= 0) {
          tasks.push({
            title: v.item.name,
            sub: v.subject.name + ' · ' + v.chapter.name + ' · P' + (v.item.page || 1),
            icon: 'board', group: '任务',
            run: () => {
              global.Board.state.subjectId = v.subject.id;
              Settings.patch({ board: { lastSubject: v.subject.id } });
              app.go('board');
            }
          });
        }
      });
      items = items.concat(tasks.slice(0, 14));

      /* 讲义匹配 */
      items = items.concat(global.Reader.searchAll(s, 8));

      Palette.renderList(items, '搜索结果');
    },
    renderList(items, emptyGroup) {
      const box = $('#paletteList');
      if (!box) return;
      Palette.results = items;
      Palette.cursor = 0;
      if (!items.length) {
        box.innerHTML = '<div class="palette__empty">没有找到相关内容</div>';
        return;
      }
      let html = '';
      let lastGroup = null;
      items.forEach((it, i) => {
        const g = it.group || emptyGroup;
        if (g !== lastGroup) {
          html += '<div class="palette__group">' + escapeHtml(g) + '</div>';
          lastGroup = g;
        }
        html += '<button class="palette__item' + (i === 0 ? ' is-cursor' : '') + '" data-idx="' + i + '">' +
          icon(it.icon || 'info') +
          '<span class="palette__item-main">' +
            '<span class="palette__item-title">' + escapeHtml(it.title) + '</span>' +
            '<span class="palette__item-sub">' + escapeHtml(it.sub || '') + '</span>' +
          '</span>' +
        '</button>';
      });
      box.innerHTML = html;
    },
    move(delta) {
      if (!Palette.results.length) return;
      Palette.cursor = (Palette.cursor + delta + Palette.results.length) % Palette.results.length;
      $$('.palette__item').forEach((n, i) => n.classList.toggle('is-cursor', i === Palette.cursor));
      const cur = $$('.palette__item')[Palette.cursor];
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
    },
    run() {
      const it = Palette.results[Palette.cursor];
      if (!it) return;
      Palette.close();
      try { it.run(); } catch (e) { Toast.show('执行失败：' + (e.message || e), 'bad'); }
    }
  };

  /* ======================= 全局事件 ======================= */
  function bindGlobal() {
    /* Sheet 关闭 */
    document.addEventListener('click', (e) => {
      if (e.target.closest('#sheet [data-close]')) XZ.Sheet.close();
      if (e.target.closest('#palette [data-close]')) Palette.close();

      /* 顶栏云同步状态灯：点击跳设置页云同步区 / 手动同步 */
      if (e.target.closest('[data-act="sync-dot"]')) {
        const st = XZ.SyncDot.state();
        if (st === 'off') {
          app.go('settings');
          setTimeout(() => {
            const el = document.querySelector('[data-cloud-card]');
            if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          }, 260);
          return;
        }
        if (st === 'error') {
          Toast.show('正在重试同步…');
          XZ.Cloud.syncDown().then((r) => {
            Toast.show(r && r.changed ? '已同步云端最新数据' : '同步完成', 'ok');
            render();
          }).catch((err) => { Toast.show(err.message || '同步失败', 'bad'); });
          return;
        }
        XZ.Cloud.pushNow().then(() => {
          Toast.show('已同步到云端', 'ok');
        }).catch((err) => { Toast.show(err.message || '同步失败', 'bad'); });
        return;
      }
    });

    /* 云同步状态变化：只更新灯，不重绘整页 */
    XZ.Cloud.onStatus(() => { try { XZ.SyncDot.paint(); } catch (e) {} });

    /* 命令面板 */
    const palInput = $('#paletteInput');
    if (palInput) {
      palInput.addEventListener('input', () => Palette.paint(palInput.value));
      palInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); Palette.move(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); Palette.move(-1); }
        else if (e.key === 'Enter') { e.preventDefault(); Palette.run(); }
        else if (e.key === 'Escape') { Palette.close(); }
      });
    }
    const palList = $('#paletteList');
    if (palList) {
      palList.addEventListener('click', (e) => {
        const item = e.target.closest('[data-idx]');
        if (!item) return;
        Palette.cursor = Number(item.dataset.idx);
        Palette.run();
      });
    }

    /* 快捷键 */
    document.addEventListener('keydown', (e) => {
      const mod = e.metaKey || e.ctrlKey;

      if (mod && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        if (Palette.isOpen()) Palette.close(); else Palette.open();
        return;
      }

      if (e.key === 'Escape') {
        if (Palette.isOpen()) { Palette.close(); return; }
        if (XZ.Sheet.isOpen()) { XZ.Sheet.close(); return; }
      }

      /* 输入中不处理数字快捷键 */
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable)) return;

      if (Palette.isOpen()) return;

      if (currentRoute === 'board') {
        const n = Number(e.key);
        if (n >= 1 && n <= 5) {
          const subj = global.Board.data.subjects[n - 1];
          if (subj) {
            global.Board.state.subjectId = subj.id;
            Settings.patch({ board: { lastSubject: subj.id } });
            app.refresh();
          }
        }
      }

      if (e.key === '/') { e.preventDefault(); Palette.open(); }
    });

    window.addEventListener('hashchange', render);
    window.addEventListener('resize', XZ.debounce(() => { /* 布局重算留空，CSS 已自适应 */ }, 200));

    /* 网络恢复 / 回到前台时补一次同步，弱网下不至于一直停在失败状态 */
    window.addEventListener('online', () => {
      if (!XZ.Cloud.ready()) return;
      XZ.Cloud.syncDown().then((r) => { if (r && r.changed) render(); }).catch(() => {});
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (!XZ.Cloud.ready()) return;
      if (Settings.get('cloud.auto', true) === false) return;
      XZ.Cloud.flush();
    });

    /* 网页版可「安装到桌面」：抓住浏览器给出的安装提示，设置页里主动触发 */
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      global.__xzInstallPrompt = e;
    });
    window.addEventListener('appinstalled', () => {
      global.__xzInstallPrompt = null;
      Toast.show('已安装到桌面', 'ok');
    });
  }

  /* ======================= 启动 ======================= */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return;
    /* 本机调试（localhost / 127.0.0.1）不装 Service Worker：
       否则关掉本地服务后浏览器仍能从缓存打开页面，会误以为服务没停 */
    if (/^(localhost|127\.0\.0\.1|\[::1\]|::1)$/i.test(location.hostname)) {
      /* 顺手清掉以前注册过的，避免旧缓存继续生效 */
      try {
        navigator.serviceWorker.getRegistrations()
          .then((rs) => rs.forEach((r) => r.unregister()))
          .catch(() => {});
        if (window.caches && caches.keys) {
          caches.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => {});
        }
      } catch (e) {}
      return;
    }
    /* APK 内资源已经打包在安装包里，无需 Service Worker */
    try {
      if (typeof AndroidBridge !== 'undefined' && AndroidBridge) return;
    } catch (e) { return; }
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  function boot() {
    try {
      /* 主题与宽屏布局要在首帧渲染前应用，避免闪一下默认蓝 / 单栏 */
      try { if (global.XZ.Theme) global.XZ.Theme.apply(global.XZ.Theme.current(), { silent: true }); } catch (e) {}
      try { if (global.SettingsView && global.SettingsView.applyWide) global.SettingsView.applyWide(); } catch (e) {}
      buildTabbar();
      bindGlobal();
      XZ.bindExternalLinks();
      XZ.Cloud.refresh();
      render();
      registerSW();
      /* 把「外链打开方式」同步给原生层，作为兜底跳转的依据 */
      try {
        const br = XZ.androidBridge();
        const b = Settings.get('browser', {}) || {};
        if (br && typeof br.setBrowserPref === 'function') br.setBrowserPref(b.mode || 'auto', b.pkg || '');
      } catch (e) {}
      /* 自动备份：开启后每次打开都覆盖上一次（只保留一份）。
         先等旧版作文图片迁移到 IndexedDB，避免把大段 base64 再复制一份、把 localStorage 撑爆 */
      try {
        const mediaReady = (global.Writing && typeof global.Writing.ensureMediaReady === 'function')
          ? global.Writing.ensureMediaReady() : Promise.resolve();
        Promise.resolve(mediaReady).catch(function () {}).then(function () {
          try { XZ.AutoBackup.runOnBoot(); } catch (e) { console.warn('自动备份失败', e); }
        });
      } catch (e) { console.warn('自动备份失败', e); }
      /* 后台云同步：开关打开且允许自动同步时，启动即拉取并合并 */
      try {
        if (XZ.Cloud.ready() && Settings.get('cloud.auto', true) !== false) {
          XZ.Cloud.syncDown().then((r) => {
            if (r && r.changed) render();
          }).catch((e) => { console.warn('云同步失败：' + (e && e.message || e)); });
        }
      } catch (e) {}
    } catch (err) {
      console.error(err);
      const boot = $('#boot');
      if (boot) {
        boot.hidden = false;
        boot.textContent = '启动失败：' + (err && err.message ? err.message : err);
      }
    }
  }

  global.App = app;
  global.Palette = Palette;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
