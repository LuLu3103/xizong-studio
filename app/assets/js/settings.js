/* ==========================================================================
   设置模块
   数据总览 · 云同步 · 导入导出 · 外观 · 关于
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Store, KEYS, Settings, Toast, pageHead } = XZ;

  /* 外观摘要：海盐蓝 · 圆润 · 纯净 */
  function themeSummary() {
    const T = global.XZ.Theme;
    if (!T) return '默认';
    const t = T.current();
    const p = T.paletteOf(t.accent);
    const sh = T.shapeOf(t.shape);
    const tx = (T.TEXTURES.find((x) => x.id === t.texture) || { name: '纯净' }).name;
    return p.name + ' · ' + sh.name + ' · ' + tx;
  }

  /* 屏幕方向：优先走原生桥（APK），网页端退化为本地设置 */
  const ORIENT_KEY = 'xz.orient.v1';
  function currentOrientation() {
    try {
      const b = XZ.androidBridge && XZ.androidBridge();
      if (b && typeof b.getOrientation === 'function') {
        const v = b.getOrientation();
        if (v === 'landscape' || v === 'portrait') return v;
        return 'auto';
      }
    } catch (e) {}
    try {
      const v = localStorage.getItem(ORIENT_KEY);
      if (v === 'landscape' || v === 'portrait') return v;
    } catch (e) {}
    return 'auto';
  }

  function setOrientation(mode) {
    let native = false;
    try {
      const b = XZ.androidBridge && XZ.androidBridge();
      if (b && typeof b.setOrientation === 'function') { b.setOrientation(mode); native = true; }
    } catch (e) {}
    try { localStorage.setItem(ORIENT_KEY, mode); } catch (e) {}
    applyOrientationFallback(mode);
    return native;
  }

  /* 浏览器环境：横屏时提示旋转；无法真正锁定方向 */
  function applyOrientationFallback(mode) {
    document.documentElement.setAttribute('data-orient', mode || 'auto');
  }

  /* 宽屏 / 横屏布局：auto 由屏幕比例决定，on 强制双栏，off 保持单栏 */
  function applyWide() {
    const mode = XZ.Settings.get('ui.wide', 'auto') || 'auto';
    const root = document.documentElement;
    root.setAttribute('data-wide', mode);
  }

  /* 可折叠卡片：点标题行展开/收起，默认收起 */
  function foldCard(id, titleIcon, title, body, opts) {
    const o = opts || {};
    return '<details class="card card--pad fold"' + (o.open ? ' open' : '') + ' data-fold="' + id + '"' +
      (id === 'cloud' ? ' data-cloud-card' : '') + '>' +
      '<summary class="fold__head">' +
        '<h2 class="card__title">' + icon(titleIcon, 'ico--sm') + escapeHtml(title) + '</h2>' +
        '<span class="fold__side">' + (o.side || '') + '<span class="fold__caret">' + icon('down', 'ico--sm') + '</span></span>' +
      '</summary>' +
      '<div class="fold__body">' + body + '</div>' +
    '</details>';
  }

  function render() {
    const s = Settings.all();
    const cloud = s.cloud || {};
    const cloudReady = XZ.Cloud.ready();
    const cloudStatus = XZ.Cloud.status();
    const statusText = { off: '未绑定', idle: '待同步', syncing: '同步中', synced: '已同步', error: '同步失败' }[cloudStatus] || '未绑定';
    const cloudErr = XZ.Cloud.error();
    const lastAt = XZ.Cloud.lastSyncAt();
    const cloudHint = !cloudReady
      ? '生成或填入同步码后即可跨设备同步'
      : (cloudStatus === 'error'
          ? ('同步失败：' + (cloudErr || '未知原因'))
          : (lastAt ? '上次同步 ' + XZ.fmtDateTime(lastAt) : '已绑定，等待同步'));
    const bak = s.backup || {};
    const bakMeta = XZ.AutoBackup.meta();
    const br = s.browser || {};
    const brLabel = br.mode === 'custom' ? (br.label || '指定浏览器') : '每次询问';
    const ap = global.Writing.activeProvider() || {};
    const upMeta = XZ.Update.meta();
    const updateHint = upMeta
      ? (upMeta.hasUpdate ? ('发现新版本 v' + upMeta.latest + '，点击更新') : ('已是最新版本 · ' + XZ.fmtDateTime(upMeta.at)))
      : '';
    const wideMode = (s.ui && s.ui.wide) || 'auto';
    const wideLabel = { auto: '自动', on: '开启', off: '关闭' }[wideMode] || '自动';
    const orient = currentOrientation();
    const hasNativeBridge = (() => {
      try { const b = XZ.androidBridge && XZ.androidBridge(); return !!(b && typeof b.setOrientation === 'function'); } catch (e) { return false; }
    })();
    const canInstall = !!global.__xzInstallPrompt;
    const orientHint = {
      auto: '跟随手机自动旋转（推荐）',
      landscape: '锁定横屏，适合平板或横放手机',
      portrait: '锁定竖屏'
    }[orient] || '跟随手机自动旋转（推荐）';

    return '' +
      pageHead({
        title: '设置',
        icon: 'settings',
        sub: '数据、同步与偏好',
        full: true
      }) +

      '<div class="stack">' +

        /* ---------- 数据总览 ---------- */
        foldCard('overview', 'grid', '数据总览',
          '<div class="stat-row">' +
            '<div class="stat"><div class="stat__num num">' + global.Board.grandDone() + '</div><div class="stat__label">已完成任务</div></div>' +
            '<div class="stat"><div class="stat__num num">' + global.Board.grandTotal() + '</div><div class="stat__label">任务总数</div></div>' +
            '<div class="stat"><div class="stat__num num">' + global.Writing.essayStore().history.length + '</div><div class="stat__label">批改记录</div></div>' +
          '</div>' +
          '<div class="stat-row mt-2">' +
            '<div class="stat"><div class="stat__num num">' + global.Mnemonic.stats().mastered + '</div><div class="stat__label">已掌握口诀</div></div>' +
            '<div class="stat"><div class="stat__num num">' + global.Mnemonic.stats().days + '</div><div class="stat__label">抽背天数</div></div>' +
          '</div>',
          { side: '<span class="badge badge--muted">' + global.Board.grandDone() + '/' + global.Board.grandTotal() + '</span>' }
        ) +

        /* ---------- 数据备份（含自动备份） ---------- */
        foldCard('backup', 'download', '数据备份',
          '<div class="set-row">' +
            '<div class="set-row__main">' +
              '<div class="set-row__title">自动备份</div>' +
              '<div class="set-row__sub">每次打开自动备份一次，覆盖上一次（只保留一份）' +
                (bakMeta ? ' · 上次 ' + XZ.fmtDateTime(bakMeta.at) : '') + '</div>' +
            '</div>' +
            '<button class="switch' + (bak.auto ? ' is-on' : '') + '" data-act="toggle-autobak" role="switch" aria-checked="' + !!bak.auto + '"></button>' +
          '</div>' +
          '<div class="stack stack--sm mt-2">' +
            '<button class="set-row set-row--btn" data-act="export-all">' +
              '<span class="set-row__icon">' + icon('download', 'ico--sm') + '</span>' +
              '<span class="set-row__main"><span class="set-row__title">导出全部数据</span>' +
              '<span class="set-row__sub">进度 + 口诀 + 批改历史 + 设置（JSON）</span></span>' +
              icon('right', 'ico--sm') +
            '</button>' +
            '<button class="set-row set-row--btn" data-act="import-all">' +
              '<span class="set-row__icon">' + icon('upload', 'ico--sm') + '</span>' +
              '<span class="set-row__main"><span class="set-row__title">导入数据</span>' +
              '<span class="set-row__sub">从备份文件恢复，可选择合并</span></span>' +
              icon('right', 'ico--sm') +
            '</button>' +
            (bakMeta
              ? '<button class="set-row set-row--btn" data-act="restore-autobak">' +
                  '<span class="set-row__icon">' + icon('refresh', 'ico--sm') + '</span>' +
                  '<span class="set-row__main"><span class="set-row__title">从自动备份恢复</span>' +
                  '<span class="set-row__sub">' + XZ.fmtDateTime(bakMeta.at) + ' · ' + Math.round(bakMeta.size / 1024) + ' KB</span></span>' +
                  icon('right', 'ico--sm') +
                '</button>'
              : '') +
            '<button class="set-row set-row--btn" data-act="export-report">' +
              '<span class="set-row__icon">' + icon('chart', 'ico--sm') + '</span>' +
              '<span class="set-row__main"><span class="set-row__title">导出学习报告</span>' +
              '<span class="set-row__sub">生成 Markdown 汇总，可粘贴到笔记</span></span>' +
              icon('right', 'ico--sm') +
            '</button>' +
            '<button class="set-row set-row--btn set-row--danger" data-act="clear-all">' +
              '<span class="set-row__icon">' + icon('trash', 'ico--sm') + '</span>' +
              '<span class="set-row__main"><span class="set-row__title">清空全部数据</span>' +
              '<span class="set-row__sub">不可恢复，请先导出备份</span></span>' +
              icon('right', 'ico--sm') +
            '</button>' +
          '</div>',
          { side: '<span class="badge ' + (bak.auto ? 'badge--ok' : 'badge--muted') + '">' + (bak.auto ? '自动开启' : '自动关闭') + '</span>' }
        ) +

        /* ---------- 偏好 ---------- */
        foldCard('prefs', 'settings', '偏好',
          '<div class="set-row">' +
            '<div class="set-row__main">' +
              '<div class="set-row__title">看板隐藏已完成</div>' +
              '<div class="set-row__sub">只显示待完成的任务</div>' +
            '</div>' +
            '<button class="switch' + (s.board && s.board.hideDone ? ' is-on' : '') + '" data-act="toggle-hide" role="switch" aria-checked="' + !!(s.board && s.board.hideDone) + '"></button>' +
          '</div>' +
          '<div class="set-row">' +
            '<div class="set-row__main">' +
              '<div class="set-row__title">宽屏 / 横屏布局</div>' +
              '<div class="set-row__sub">' + wideLabel + '</div>' +
            '</div>' +
            '<button class="btn btn--sm" data-act="toggle-wide">' + wideLabel + '</button>' +
          '</div>' +
          (hasNativeBridge
            ? '<div class="set-row set-row--col">' +
                '<div class="set-row__main">' +
                  '<div class="set-row__title">屏幕方向</div>' +
                  '<div class="set-row__sub">' + orientHint + '</div>' +
                '</div>' +
                '<div class="segmented segmented--sm mt-1" role="tablist">' +
                  [['auto','跟随系统'],['landscape','横屏'],['portrait','竖屏']].map(([v, label]) =>
                    '<button class="segmented__btn' + (orient === v ? ' is-active' : '') + '" data-act="set-orient" data-orient="' + v + '" role="tab" aria-selected="' + (orient === v) + '">' + label + '</button>'
                  ).join('') +
                '</div>' +
              '</div>'
            : '') +
          '<div class="set-row">' +
            '<div class="set-row__main">' +
              '<div class="set-row__title">讲义在线源</div>' +
              '<div class="set-row__sub nowrap" style="max-width:100%;overflow:hidden;text-overflow:ellipsis">' + escapeHtml(s.pdfBase || '未设置') + '</div>' +
            '</div>' +
            '<button class="btn btn--sm" data-act="pdf-settings">修改</button>' +
          '</div>' +
          '<div class="set-row">' +
            '<div class="set-row__main">' +
              '<div class="set-row__title">作文服务商</div>' +
              '<div class="set-row__sub">' + escapeHtml(ap.name || '未配置') + '</div>' +
            '</div>' +
            '<button class="btn btn--sm" data-act="essay-settings">配置</button>' +
          '</div>' +
          '<div class="set-row">' +
            '<div class="set-row__main">' +
              '<div class="set-row__title">外链打开方式</div>' +
              '<div class="set-row__sub">' + (hasNativeBridge
                ? '讲义 PDF / 常用入口用哪个浏览器打开'
                : '网页版：链接在新标签页打开') + '</div>' +
            '</div>' +
            (hasNativeBridge
              ? '<button class="btn btn--sm" data-act="browser-settings">' + escapeHtml(brLabel) + '</button>'
              : '<span class="badge badge--muted">新标签页</span>') +
          '</div>',
          { side: '<span class="badge badge--muted">' + escapeHtml(themeSummary()) + '</span>' }
        ) +

        /* ---------- 外观 ---------- */
        foldCard('theme', 'palette', '外观主题',
          '<button class="set-row set-row--btn" data-act="open-theme">' +
            '<span class="set-row__icon">' + icon('sparkle', 'ico--sm') + '</span>' +
            '<span class="set-row__main"><span class="set-row__title">主题色 · 圆角 · 背景</span>' +
            '<span class="set-row__sub">' + escapeHtml(themeSummary()) + '</span></span>' +
            icon('right', 'ico--sm') +
          '</button>',
          { side: '<span class="badge badge--muted">' + escapeHtml(themeSummary()) + '</span>' }
        ) +

        /* ---------- 云同步 ---------- */
        foldCard('cloud', 'cloud', '跨设备云同步',
          '<div class="cloud-state">' +
            '<span class="cloud-state__dot ' + (cloudReady ? 'is-ok' : '') + '"></span>' +
            '<div class="cloud-state__main">' +
              '<div class="cloud-state__title">' + (cloudReady ? escapeHtml(cloud.code) : '未绑定同步码') + '</div>' +
              '<div class="cloud-state__sub">' + escapeHtml(cloudHint) + '</div>' +
            '</div>' +
            (cloudReady
              ? '<button class="btn btn--sm" data-act="cloud-unbind">解绑</button>'
              : '') +
          '</div>' +

          (cloudReady
            ? '<div class="row-flex mt-2" style="gap:8px">' +
                '<button class="btn btn--sm btn--block" data-act="cloud-pull">' + icon('download', 'ico--sm') + '拉取云端</button>' +
                '<button class="btn btn--sm btn--block btn--primary" data-act="cloud-push">' + icon('upload', 'ico--sm') + '上传本机</button>' +
              '</div>' +
              '<div class="set-row mt-2">' +
                '<div class="set-row__main">' +
                  '<div class="set-row__title">打开时自动同步</div>' +
                  '<div class="set-row__sub">启动后自动拉取云端进度并合并</div>' +
                '</div>' +
                '<button class="switch' + (cloud.auto !== false ? ' is-on' : '') + '" data-act="toggle-cloud-auto" role="switch" aria-checked="' + (cloud.auto !== false) + '"></button>' +
              '</div>'
            : '<div class="mt-2">' +
                '<label class="field"><span class="field__label">同步码</span>' +
                  '<div class="row-flex" style="gap:8px">' +
                    '<input class="input" id="cloudCode" value="' + escapeHtml(cloud.code || '') + '" placeholder="例如 XZ-AB12CD" autocapitalize="characters" spellcheck="false">' +
                    '<button class="btn btn--sm" data-act="gen-code">生成</button>' +
                  '</div>' +
                  '<p class="field__hint mt-1">同一个同步码 = 同一份进度。换手机时填同样的码即可接上。</p>' +
                '</label>' +
                '<button class="btn btn--block btn--primary mt-2" data-act="cloud-bind">' + icon('cloud', 'ico--sm') + '绑定并同步</button>' +
              '</div>') +

          '<div class="hint-box mt-2">' + icon('info', 'ico--sm') +
            '<span>服务器已内置，无需配置。同步码请当作密码保管，知道它的人都能读写这份进度。' +
            '进度看板、口诀抽背、作文批改记录（含服务商配置与 API Key）会自动同步。</span>' +
          '</div>',
          { side: '<span class="badge ' + (cloudReady ? (cloudStatus === 'error' ? 'badge--warn' : 'badge--ok') : 'badge--muted') + '">' + statusText + '</span>' }
        ) +

        /* ---------- 关于 ---------- */
        foldCard('about', 'info', '关于',
          '<p class="text-sm text-muted" style="margin:0 0 10px">' +
            '西综研习台 · 进度看板、口诀抽背、讲义阅读、作文批改，一个 App 走完。' +
            '纯静态应用，数据默认只存本机，可选用内置云端做跨设备同步。' +
          '</p>' +
          '<div class="row-flex row-flex--between text-sm mb-2">' +
            '<span class="text-muted">版本</span>' +
            '<span class="num">' + XZ.APP_VERSION + ' <span class="text-muted">· ' + XZ.APP_BUILD + '</span>' +
              (XZ.isNative() ? '' : ' <span class="badge badge--muted">网页版</span>') + '</span>' +
          '</div>' +
          '<div class="stack stack--sm mt-2">' +
            (XZ.isNative()
              ? ''
              : '<button class="set-row set-row--btn" data-act="install-app">' +
                  '<span class="set-row__icon">' + icon('download', 'ico--sm') + '</span>' +
                  '<span class="set-row__main"><span class="set-row__title">安装到桌面</span>' +
                  '<span class="set-row__sub">' + (canInstall ? '装成独立应用，和 APP 一样全屏打开' : '用浏览器菜单「添加到主屏幕 / 安装应用」') + '</span></span>' +
                  icon('right', 'ico--sm') +
                '</button>') +
            '<button class="set-row set-row--btn" data-act="show-guide">' +
              '<span class="set-row__icon">' + icon('book', 'ico--sm') + '</span>' +
              '<span class="set-row__main"><span class="set-row__title">使用说明</span>' +
              '<span class="set-row__sub">四个模块怎么用、数据存在哪里</span></span>' +
              icon('right', 'ico--sm') +
            '</button>' +
            '<button class="set-row set-row--btn" data-act="show-changelog">' +
              '<span class="set-row__icon">' + icon('clock', 'ico--sm') + '</span>' +
              '<span class="set-row__main"><span class="set-row__title">更新说明</span>' +
              '<span class="set-row__sub">每个版本改了什么</span></span>' +
              icon('right', 'ico--sm') +
            '</button>' +
            '<button class="set-row set-row--btn" data-act="check-update">' +
              '<span class="set-row__icon">' + icon('refresh', 'ico--sm') + '</span>' +
              '<span class="set-row__main"><span class="set-row__title">检查更新</span>' +
              '<span class="set-row__sub">' + (updateHint || '查看是否有新版本') + '</span></span>' +
              icon('right', 'ico--sm') +
            '</button>' +
          '</div>' +
          '<div class="wrap-flex mt-2">' +
            '<a class="btn btn--sm" href="https://github.com/LuLu3103/306-All" target="_blank" rel="noopener">' + icon('link', 'ico--sm') + '306-All</a>' +
            '<a class="btn btn--sm" href="https://github.com/LuLu3103/306-mini-book" target="_blank" rel="noopener">' + icon('link', 'ico--sm') + '306-mini-book</a>' +
            '<a class="btn btn--sm" href="https://github.com/LuLu3103/composition-correct" target="_blank" rel="noopener">' + icon('link', 'ico--sm') + 'composition-correct</a>' +
          '</div>'
        ) +

      '</div>';
  }

  /* ======================= 使用说明 / 更新说明 ======================= */
  function guideSheet() {
    XZ.Sheet.open(
      '<h3 class="sheet__title">使用说明</h3>' +
      '<div class="doc">' +
        '<h4>今日</h4>' +
        '<p>总进度环显示全部任务完成度；下面是口诀抽背入口与两套讲义的进度条，点一下直接跳到对应页面。</p>' +
        '<h4>进度看板</h4>' +
        '<p>按讲义 → 学科 → 章节分组。点圆圈勾掉一个任务；右上角可全部展开 / 收起，漏斗按钮筛选，图表按钮看统计。</p>' +
        '<h4>口诀抽背</h4>' +
        '<p>2189 条医学口诀，按科目分组，章节用下拉菜单筛选。随机抽、按顺序、收藏、已掌握四种抽法；口诀和解释默认盖住，先自己回忆再点开对答案。收藏和「标记已掌握」都是开关，再点一次就能取消。打开「跳过已掌握」后就不再抽到已经背下来的。</p>' +
        '<h4>讲义阅读</h4>' +
        '<p>讲义 PDF 从在线源加载，需要联网。点任意条目会在浏览器里打开对应页。</p>' +
        '<h4>作文批改</h4>' +
        '<p>先到「设置 → 作文服务商」填好接口地址、API Key，并添加一个或多个模型（点标签可设为默认）。提交页可随时切换用哪个模型批改；可粘贴文字或上传图片；点「新作文」会把当前内容存成草稿并清空，方便连续批改。批改结果顶部有评分卡片。</p>' +
        '<h4>云同步</h4>' +
        '<p>服务器已内置，你只需要一个同步码：点「生成」得到码，另一台设备填同样的码点「绑定并同步」，两边的进度看板、口诀抽背、作文批改（含服务商配置与 API Key）会自动合并。打开应用会自动同步一次。每一页右上角的云图标就是状态灯：灰色=没设同步、绿色=已同步、红色=同步失败，点一下即可重试或去绑定。同步码相当于密码，别外传。</p>' +
        '<h4>横屏 / 平板</h4>' +
        '<p>把手机或平板横过来，界面会自动变成双栏并改用左侧竖排导航；也可以在「设置 → 偏好 → 宽屏 / 横屏布局」里选「开启」或「关闭」强制切换。</p>' +
        '<h4>数据存在哪</h4>' +
        '<p>数据默认只保存在本机的应用存储里；开启云同步后，进度看板、口诀抽背与作文批改记录（含服务商配置与 API Key）会同步到内置云端。换机或重装前，建议在「设置 → 数据备份 → 导出全部数据」再存一份 JSON。</p>' +
      '</div>' +
      '<button class="btn btn--block btn--primary mt-3" data-act="doc-close">知道了</button>',
      { onMount(panel) {
          panel.addEventListener('click', (e) => {
            if (e.target.closest('[data-act="doc-close"]')) XZ.Sheet.close();
          });
        } }
    );
  }

  /* ======================= 检查更新 =======================
     更新源现在还没埋，先把入口做好：
       · 有更新源时读 manifest.json（{ version, notes, url, apk }）
       · 没有配置时给出「已是最新」并说明后续会开放
     ======================================================== */
  let upAutoDone = false;

  function fmtSize(n) {
    const b = Number(n) || 0;
    if (b <= 0) return '';
    if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' KB';
    return (b / 1024 / 1024).toFixed(1) + ' MB';
  }

  function updateSheet(app) {
    /* 面板内容随 meta 变化原地重绘，避免关闭重开造成的闪烁与竞态 */
    function body(meta) {
      const rows = [];
      const hasNew = !!(meta && meta.hasUpdate);
      rows.push(
        '<div class="update-hero">' +
          '<div class="update-hero__ver num">v' + XZ.APP_VERSION +
            (hasNew
              ? '<span class="update-hero__arrow">→</span><span class="update-hero__new">v' +
                escapeHtml(meta.latest) + '</span>'
              : '') +
          '</div>' +
          '<div class="update-hero__sub">' +
            (hasNew ? '当前版本 → 最新版本' : '当前版本 · ' + XZ.APP_BUILD) +
          '</div>' +
        '</div>'
      );

      if (meta && meta.hasUpdate) {
        rows.push('<div class="hint-box">' + icon('alert', 'ico--sm') +
          '<span>发现新版本 <b>v' + escapeHtml(meta.latest) + '</b>' +
          (meta.size ? ' · ' + fmtSize(meta.size) : '') + '</span></div>');
        if (meta.notes) rows.push('<div class="update-notes">' + escapeHtml(meta.notes) + '</div>');
      } else if (meta) {
        rows.push('<div class="hint-box">' + icon('check', 'ico--sm') +
          '<span>已是最新版本（检查于 ' + XZ.fmtDateTime(meta.at) + '）</span></div>');
      } else {
        rows.push('<div class="hint-box">' + icon('info', 'ico--sm') +
          '<span>点「立即检查」看看有没有新版本。</span></div>');
      }

      const native = XZ.isNative();
      return '<h3 class="sheet__title">检查更新</h3>' +
        '<p class="sheet__text">保持最新版本，修复问题与新功能会第一时间同步。' +
          (native ? '' : '网页版数据存在浏览器里，升级不会丢。') + '</p>' +
        '<div class="stack stack--sm">' + rows.join('') + '</div>' +
        '<div class="row-flex mt-3" style="gap:10px">' +
          '<button class="btn btn--block" data-act="up-close">关闭</button>' +
          '<button class="btn btn--block btn--primary" data-act="up-check">' +
            icon('refresh', 'ico--sm') + '立即检查</button>' +
        '</div>' +
        (meta && meta.hasUpdate && meta.url
          ? '<button class="btn btn--block btn--primary mt-2" data-act="up-download">' +
              icon(native ? 'download' : 'refresh', 'ico--sm') +
              (native ? '下载新版本' : '更新到最新版本') +
              (meta.size ? '（' + fmtSize(meta.size) + '）' : '') + '</button>' +
            (native ? '' : '<p class="field__hint mt-2">网页版不用装安装包：点一下会载入最新资源，本机数据不会丢。</p>')
          : '');
    }

    /* 面板可能已被关闭或重开替换，只有仍是同一个节点才重绘。
       内容没变就不动 DOM，避免用户正要点的按钮被替换掉。 */
    function repaint(panel, meta) {
      if (!panel || !panel.isConnected) return;
      const html = body(meta);
      if (panel.__xzHtml === html) return;
      panel.__xzHtml = html;
      panel.innerHTML = html;
    }

    XZ.Sheet.open(body(XZ.Update.meta()), {
      onMount(panel) {
        /* 打开时若刚查过（30 秒内）就不重复请求，避免无谓重绘 */
        let seq = 0;
        const checkAndPaint = async () => {
          const mine = ++seq;
          const r = await XZ.Update.check();
          if (mine === seq) repaint(panel, r);
          return r;
        };
        const m0 = XZ.Update.meta();
        const fresh = m0 && m0.at && (Date.now() - m0.at < 30000);
        panel.__xzHtml = body(m0);
        if (!fresh) checkAndPaint().catch(function () {});

        panel.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-act]');
          if (!b) return;
          const act2 = b.dataset.act;

          if (act2 === 'up-close') { XZ.Sheet.close(); return; }

          if (act2 === 'up-download' || act2 === 'up-reload') {
            const m = XZ.Update.meta();
            if (!m || !m.url) return;
            const br = XZ.androidBridge();
            if (br && typeof br.downloadApk === 'function') {
              /* APK 内直接交给系统下载器，下载完点通知安装，不弹浏览器选择 */
              const name = 'xizong-studio-' + (m.latest || 'new') + '.apk';
              br.downloadApk(m.url, name);
              Toast.show('开始下载，完成后点通知安装', 'ok');
              return;
            }
            /* 网页版：清掉 SW 与缓存后带版本参数刷新，等价于「升级」 */
            b.disabled = true;
            b.innerHTML = '正在更新…';
            Toast.show('正在更新到最新版本…');
            try {
              if (navigator.serviceWorker) {
                const regs = await navigator.serviceWorker.getRegistrations();
                await Promise.all(regs.map((r) => r.unregister().catch(() => {})));
              }
              if (window.caches && caches.keys) {
                const keys = await caches.keys();
                await Promise.all(keys.map((k) => caches.delete(k).catch(() => {})));
              }
            } catch (err) {}
            const u = new URL(location.href);
            u.searchParams.set('_v', String(Date.now()));
            location.replace(u.toString());
            return;
          }

          if (act2 === 'up-check') {
            b.disabled = true;
            const old = b.innerHTML;
            b.innerHTML = '检查中…';
            try {
              const r = await checkAndPaint();
              if (r.hasUpdate) Toast.show('发现新版本 v' + r.latest, 'ok');
              else Toast.show('已是最新版本', 'ok');
            } catch (err) {
              Toast.show(err.message || '检查失败', 'bad');
              b.disabled = false;
              b.innerHTML = old;
            }
            return;
          }
        });
      }
    });
  }


  function changelogSheet() {
    const LOG = [
      { v: '5.2.1', d: '2026-12-14', items: [
        '修复：查看批改历史时，现在能同时看到对应的题目、作文原文和当时上传的图片',
        '修复：图片批改十几篇后提示「本地存储空间不足」——图片改存本地图片库，不再挤占 localStorage；旧记录自动迁移释放空间',
        '修复：批改结果卡片支持 Markdown 渲染（粗体、标题、列表、引用、表格、代码块），重点更突出',
        '优化：历史记录显示本次实际使用的模型；历史里可回看原题与原文（图片仅保存在本机，不参与云同步）'
      ] },
      { v: '5.2.0', d: '2026-12-02', items: [
        '修复：作文批改结果出现重复的空卡片，八段式现在稳定显示 8 张卡',
        '批改结果解析重写：章节内部的编号列表不再被误当成新章节',
        '同时兼容「1．」「一、」「### 1.」「**1．**」几种标题写法',
        '只有标题没写内容的空章节不再渲染成空卡片',
        '同一章节重复出现时只保留第一张'
      ] },
      { v: '3.1.0', d: '2026-12-02', items: [
        '口诀收藏与「已掌握」改成开关：点错了再点一次即可取消，不用重置',
        '新增「已掌握库」模式，和收藏库并列，随时回看已经背下来的条目',
        '章节筛选改成下拉菜单，小章节不再被横向列表挤掉',
        '作文批改一个服务商可勾选多个模型，批改时随时切换用哪个',
        '云同步范围扩大到作文服务商配置与 API Key，换机不用重填',
        '每一页顶栏新增云同步状态灯：灰=未设置、绿=已同步、红=同步失败，点一下即可重试',
        '今日页新增「口诀/题库」入口，一键打开内科 306 题库网页',
        '安卓端补齐存储、文件、通知权限'
      ] },
      { v: '3.0.0', d: '2026-12-02', items: [
        '学习转盘下线，换成「口诀抽背」：2189 条医学口诀全部内置，离线可用',
        '口诀支持随机抽 / 按顺序 / 只看收藏 / 只看已掌握，可按科目筛选，章节改下拉菜单，支持多关键词搜索',
        '口诀与解释分步揭示：先回忆再对答案；收藏与「已掌握」都是开关，再点一次即可取消',
        '今日页去掉抽签与时长统计，改为今日抽背、已掌握、连续天数',
        '今日页「常用入口」整块移除：改为「口诀抽背」+「口诀/题库」两张卡片（后者打开内科 306 题库）',
        '云同步范围调整为进度看板 + 口诀抽背 + 作文批改（含服务商配置与 API Key），三端一致',
        '作文批改支持一个服务商勾选多个模型，批改时随时切换用哪个模型',
        '每一页顶栏新增云同步状态灯：灰=未设置、绿=已同步、红=同步失败，点一下即可重试或去绑定',
        '导出 / 导入的 JSON 同步包含口诀数据，换机不丢'
      ] },
      { v: '2.2.0', d: '2026-11-29', items: [
        '「检查更新」正式接通：能查到新版本、看到更新说明，并一键下载安装',
        '下载走系统下载器，下载完点通知即可安装，不再跳浏览器绕一圈',
        '更新源与云同步共用同一套后台，收进底层不展示，换版本只需换文件',
        '检查更新会显示安装包大小，下载前心里有数'
      ] },
      { v: '2.1.0', d: '2026-11-30', items: [
        '云同步稳定性重做：请求带 15 秒超时 + 自动重试，弱网不再直接失败',
        '同步码自动规范化（忽略大小写与空格），换设备输入不会对不上',
        '上传前先与云端合并，多设备同时用也不会互相覆盖进度',
        '作文批改记录、服务商配置现在也会同步（API Key 只留在本机，绝不上传）',
        '首次绑定空云端时自动把本机数据回传，不会再出现「绑了但云端是空的」',
        '今日页新增同步失败提示条，点一下即可重试',
        '服务器地址与密钥彻底收进底层，设置里只保留同步码，不会再填错',
        '设置新增「每日学习目标」，今日页用圆环显示今日完成度与连续打卡',
        '关于新增「检查更新」入口（更新源可后续接入）',
        '修复：页面内刷新（勾任务、切章节）会跳回顶部，现在保留滚动位置'
      ] },
      { v: '2.0.0', d: '2026-11-29', items: [
        '新增跨设备云同步：内置云端服务器，填一个同步码就能多台设备共享进度',
        '云同步改为增量合并（进度取并集、记录按天去重），不会互相覆盖',
        '打开应用自动同步云端最新进度，可单独关闭自动同步',
        '新增横屏 / 平板宽屏布局：横屏自动双栏 + 左侧竖排导航，可强制开关',
        '设置新增屏幕方向：跟随系统 / 锁定横屏 / 锁定竖屏'
      ] },
      { v: '1.1.2', d: '2026-11-30', items: [
        '作文评分只显示分数数字，去掉冗余的评分文字说明',
        '每个页面页头换成该页专属图标，不再是同一个 App logo'
      ] },
      { v: '1.1.1', d: '2026-11-29', items: [
        '修复：常用入口与关于页链接会绕过「外链打开方式」直接跳浏览器',
        '修复：外链设置现在同步到原生层，WebView 兜底跳转也遵守该设置',
        '作文评分改为圆环展示，只显示分数与档次，去掉多余说明文字'
      ] },
      { v: '1.1.0', d: '2026-11-29', items: [
        '今日页常用入口精简为两个（每日计划、口诀题库）',
        '讲义来源改为纯在线源，移除本地源入口',
        '作文：内置服务商可删除、新增「新作文」按钮、结果顶部突出显示评分',
        '设置：新增自动备份开关（每次打开覆盖上一次）',
        '设置：卡片改为折叠式，按需展开',
        '设置：新增外链打开方式（指定浏览器）',
        '关于：新增使用说明与更新说明',
        '所有页面页头统一显示 logo'
      ] },
      { v: '1.0.0', d: '2026-11-29', items: [
        '首个可安装 APK 版本',
        '整合进度看板、讲义阅读、作文批改',
        '支持主题色 / 圆角 / 背景个性化',
        '支持统一单文件导入导出'
      ] }
    ];
    const html = LOG.map((x) =>
      '<div class="log">' +
        '<div class="log__head"><b class="num">v' + x.v + '</b><span class="text-xs text-muted">' + x.d + '</span></div>' +
        '<ul class="log__list">' + x.items.map((t) => '<li>' + escapeHtml(t) + '</li>').join('') + '</ul>' +
      '</div>').join('');
    XZ.Sheet.open(
      '<h3 class="sheet__title">更新说明</h3>' +
      '<p class="sheet__text">当前版本 v' + XZ.APP_VERSION + ' · ' + XZ.APP_BUILD + '</p>' +
      '<div class="stack stack--sm">' + html + '</div>' +
      '<button class="btn btn--block btn--primary mt-3" data-act="doc-close">知道了</button>',
      { onMount(panel) {
          panel.addEventListener('click', (e) => {
            if (e.target.closest('[data-act="doc-close"]')) XZ.Sheet.close();
          });
        } }
    );
  }

  /* ======================= 外链浏览器选择 ======================= */
  const KNOWN_BROWSERS = [
    { label: 'Chrome', pkg: 'com.android.chrome' },
    { label: 'Edge', pkg: 'com.microsoft.emmx' },
    { label: 'Firefox', pkg: 'org.mozilla.firefox' },
    { label: '夸克', pkg: 'com.quark.browser' },
    { label: 'UC 浏览器', pkg: 'com.UCMobile' },
    { label: 'QQ 浏览器', pkg: 'com.tencent.mtt' },
    { label: 'vivo 浏览器', pkg: 'com.vivo.browser' },
    { label: '华为浏览器', pkg: 'com.huawei.browser' },
    { label: '小米浏览器', pkg: 'com.android.browser' },
    { label: '三星浏览器', pkg: 'com.sec.android.app.sbrowser' }
  ];

  /* 读手机里真实安装的浏览器（APK 环境才有桥） */
  function installedBrowsers() {
    try {
      const b = XZ.androidBridge && XZ.androidBridge();
      if (!b || typeof b.listBrowsers !== 'function') return null;
      const raw = b.listBrowsers();
      const arr = JSON.parse(raw || '[]');
      return Array.isArray(arr) && arr.length ? arr : null;
    } catch (e) { return null; }
  }

  function browserSheet(app) {
    const cur = Settings.get('browser', {}) || {};
    const mode = cur.mode || 'auto';
    const installed = installedBrowsers();

    /* 已安装的优先展示；拿不到就退回常见浏览器清单 */
    const list = installed
      ? installed.map((x) => ({ label: x.label || x.pkg, pkg: x.pkg, on: true }))
      : KNOWN_BROWSERS.map((x) => ({ label: x.label, pkg: x.pkg, on: false }));

    const rows = list.map((k) =>
      '<button class="set-row set-row--btn' + (mode === 'custom' && (cur.pkg || '') === k.pkg ? ' is-active' : '') +
        '" data-pick-pkg="' + escapeHtml(k.pkg) + '" data-pick-label="' + escapeHtml(k.label) + '">' +
        '<span class="set-row__icon">' + icon('link', 'ico--sm') + '</span>' +
        '<span class="set-row__main"><span class="set-row__title">' + escapeHtml(k.label) +
          (k.on ? ' <span class="badge badge--ok">已安装</span>' : '') + '</span>' +
        '<span class="set-row__sub nowrap">' + escapeHtml(k.pkg) + '</span></span>' +
        icon('right', 'ico--sm') +
      '</button>').join('');

    XZ.Sheet.open(
      '<h3 class="sheet__title">外链打开方式</h3>' +
      '<p class="sheet__text">讲义 PDF、常用入口等外部链接点开后用哪个浏览器。选「每次询问」时系统会弹出选择框，可以临时挑一个。</p>' +
      '<div class="stack stack--sm mt-2">' +
        '<button class="set-row set-row--btn' + (mode === 'auto' ? ' is-active' : '') + '" data-pick-auto="1">' +
          '<span class="set-row__icon">' + icon('alert', 'ico--sm') + '</span>' +
          '<span class="set-row__main"><span class="set-row__title">每次询问</span>' +
          '<span class="set-row__sub">弹出系统选择框，自己挑浏览器</span></span>' +
          icon('right', 'ico--sm') +
        '</button>' +
        rows +
      '</div>' +
      '<div class="sheet__label mt-3">手动填包名（可选）</div>' +
      '<label class="field"><span class="field__label">浏览器包名</span>' +
        '<input class="input" id="pkgInput" value="' + escapeHtml(cur.pkg || '') + '" placeholder="com.example.browser"></label>' +
      '<div class="hint-box mt-2">' + icon('info', 'ico--sm') +
        '<span>' + (installed
          ? '上面是手机里已安装的浏览器。'
          : '当前环境读不到已安装列表，可从常见浏览器里选，或手动填包名。') +
        '指定的浏览器没安装时会自动回退到系统选择框。</span>' +
      '</div>' +
      '<button class="btn btn--block btn--primary mt-3" data-act="br-save">保存</button>',
      { onMount(panel) {
          let pick = { mode: mode, pkg: cur.pkg || '', label: cur.label || '' };
          panel.addEventListener('click', (e) => {
            const auto = e.target.closest('[data-pick-auto]');
            if (auto) {
              pick = { mode: 'auto', pkg: '', label: '' };
              $$('[data-pick-pkg]', panel).forEach((b) => b.classList.remove('is-active'));
              auto.classList.add('is-active');
              return;
            }
            const b = e.target.closest('[data-pick-pkg]');
            if (b) {
              pick = { mode: 'custom', pkg: b.dataset.pickPkg || '', label: b.dataset.pickLabel || '' };
              $$('[data-pick-pkg]', panel).forEach((x) => x.classList.toggle('is-active', x === b));
              const a2 = $('[data-pick-auto]', panel);
              if (a2) a2.classList.remove('is-active');
              return;
            }
            if (e.target.closest('[data-act="br-save"]')) {
              const manual = String(($('#pkgInput', panel) || {}).value || '').trim();
              let next = pick;
              if (manual && manual !== pick.pkg) next = { mode: 'custom', pkg: manual, label: '自定义浏览器' };
              Settings.patch({ browser: next });
              /* 同步给原生层：WebView 兜底跳转也按同一设置走 */
              try {
                const br = XZ.androidBridge();
                if (br && typeof br.setBrowserPref === 'function') {
                  br.setBrowserPref(next.mode, next.pkg || '');
                }
              } catch (err) {}
              XZ.Sheet.close();
              Toast.show(next.mode === 'auto' ? '已设为每次询问' : '已指定浏览器：' + (next.label || next.pkg), 'ok');
              app.refresh();
            }
          });
        } }
    );
  }

  /* ======================= 报告 ======================= */
  function buildReport() {
    const total = global.Board.grandTotal();
    const done = global.Board.grandDone();
    const pct = total ? Math.round((done / total) * 100) : 0;
    const mn = global.Mnemonic.stats();
    const hist = global.Writing.essayStore().history;

    const lines = [];
    lines.push('# 西综研习台 · 学习报告');
    lines.push('');
    lines.push('生成时间：' + new Date().toLocaleString('zh-CN'));
    lines.push('');
    lines.push('## 总体进度');
    lines.push('');
    lines.push('- 任务完成：' + done + ' / ' + total + '（' + pct + '%）');
    lines.push('');
    lines.push('## 分学科进度');
    lines.push('');
    lines.push('| 讲义 | 学科 | 已完成 | 总数 | 进度 |');
    lines.push('| --- | --- | --- | --- | --- |');
    Object.keys(global.Board.DATASETS).forEach((k) => {
      const ds = global.Board.DATASETS[k];
      (ds.data.subjects || []).forEach((s) => {
        const meta = global.Board.INDEXES[k].bySubject[s.id];
        const dn = global.Board.doneCountOf(k, s);
        const p = meta.count ? Math.round((dn / meta.count) * 100) : 0;
        lines.push('| ' + ds.name + ' | ' + s.name + ' | ' + dn + ' | ' + meta.count + ' | ' + p + '% |');
      });
    });
    lines.push('');
    lines.push('## 口诀抽背');
    lines.push('');
    lines.push('- 已掌握：' + mn.mastered + ' 条');
    lines.push('- 收藏：' + mn.favs + ' 条');
    lines.push('- 累计抽背：' + mn.totalDraws + ' 条');
    lines.push('- 连续天数：' + mn.streak + ' 天');
    lines.push('');
    if (hist.length) {
      lines.push('## 最近批改');
      lines.push('');
      hist.slice(0, 10).forEach((h) => {
        lines.push('- ' + XZ.fmtDateTime(h.at) + ' · ' + (h.title || '未命名') + '（' + (h.model || '') + '）');
      });
      lines.push('');
    }
    return lines.join('\n');
  }

  /* ======================= 挂载 ======================= */
  function mount(root, app) {
    root.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.dataset.act;

      if (name === 'toggle-cloud-auto') {
        const cur = Settings.get('cloud.auto', true) !== false;
        Settings.patch({ cloud: { auto: !cur } });
        Toast.show(cur ? '已关闭自动同步' : '已开启自动同步', 'ok');
        app.refresh();
        return;
      }

      if (name === 'toggle-hide') {
        const cur = !!Settings.get('board.hideDone', false);
        Settings.patch({ board: { hideDone: !cur } });
        app.refresh();
        return;
      }

      if (name === 'set-orient') {
        const mode = act.dataset.orient || 'auto';
        const native = setOrientation(mode);
        if (mode === 'auto') Toast.show('已跟随系统方向', 'ok');
        else if (native) Toast.show(mode === 'landscape' ? '已锁定横屏' : '已锁定竖屏', 'ok');
        else Toast.show('浏览器里无法锁定方向，装 APK 后生效', 'bad');
        app.refresh();
        return;
      }

      if (name === 'toggle-wide') {
        const cur = Settings.get('ui.wide', 'auto');
        const order = ['auto', 'on', 'off'];
        const next = order[(order.indexOf(cur) + 1) % order.length];
        Settings.patch({ ui: { wide: next } });
        applyWide();
        Toast.show({ auto: '宽屏：自动', on: '宽屏：始终开启', off: '宽屏：始终关闭' }[next], 'ok');
        app.refresh();
        return;
      }

      if (name === 'toggle-autobak') {
        const cur = !!(Settings.get('backup', {}) || {}).auto;
        Settings.patch({ backup: { auto: !cur } });
        if (!cur) XZ.AutoBackup.save(true);
        Toast.show(cur ? '已关闭自动备份' : '已开启自动备份（每次打开覆盖一次）', 'ok');
        app.refresh();
        return;
      }

      if (name === 'restore-autobak') {
        const meta = XZ.AutoBackup.meta();
        if (!meta) { Toast.show('还没有自动备份', 'bad'); return; }
        const yes = await XZ.confirmDialog({
          title: '从自动备份恢复',
          text: '将用 ' + XZ.fmtDateTime(meta.at) + ' 的自动备份覆盖当前全部数据，无法撤销。',
          okText: '覆盖恢复', danger: true
        });
        if (!yes) return;
        try {
          XZ.AutoBackup.restore();
          Toast.show('已从自动备份恢复', 'ok');
          app.refresh();
        } catch (err) {
          Toast.show(err.message || '恢复失败', 'bad');
        }
        return;
      }

      if (name === 'check-update') { updateSheet(app); return; }
      if (name === 'show-guide') { guideSheet(); return; }
      if (name === 'show-changelog') { changelogSheet(); return; }
      if (name === 'browser-settings') { browserSheet(app); return; }

      if (name === 'gen-code') {
        const code = 'XZ-' + Math.random().toString(36).slice(2, 6).toUpperCase() +
                     Math.random().toString(36).slice(2, 4).toUpperCase();
        const input = $('#cloudCode');
        if (input) input.value = code;
        Toast.show('已生成同步码：' + code, 'ok');
        return;
      }

      if (name === 'cloud-bind') {
        const code = String(($('#cloudCode') || {}).value || '').trim();
        if (!code) { Toast.show('请先生成或填写同步码', 'bad'); return; }
        Settings.patch({ cloud: { code: code, enabled: true } });
        XZ.Cloud.refresh();
        act.disabled = true;
        try {
          const r = await XZ.Cloud.syncDown();
          Toast.show(r && r.empty ? '已创建云端存档' : '已绑定，云端数据已合并', 'ok');
          app.refresh();
        } catch (err) {
          Toast.show(err.message || '绑定失败', 'bad');
        } finally { act.disabled = false; }
        return;
      }

      if (name === 'cloud-unbind') {
        const yes = await XZ.confirmDialog({
          title: '解绑云同步',
          text: '只会断开与云端的连接，本机数据不受影响。之后可用同一个同步码重新绑定。',
          okText: '解绑'
        });
        if (!yes) return;
        XZ.Cloud.unbind();
        Toast.show('已解绑云同步', 'ok');
        app.refresh();
        return;
      }

      if (name === 'cloud-pull') {
        act.disabled = true;
        try {
          const r = await XZ.Cloud.syncDown();
          if (!r) { Toast.show('云同步未就绪', 'bad'); return; }
          Toast.show(r.empty ? '云端为空，已用本机数据初始化' : (r.changed ? '已拉取并合并云端进度' : '云端没有更新'), 'ok');
          app.refresh();
        } catch (err) {
          Toast.show(err.message || '拉取失败', 'bad');
        } finally { act.disabled = false; }
        return;
      }

      if (name === 'cloud-push') {
        act.disabled = true;
        try {
          await XZ.Cloud.pushNow();
          Toast.show('已上传到云端（进度 · 口诀 · 作文）', 'ok');
        } catch (err) {
          Toast.show(err.message || '上传失败', 'bad');
        } finally { act.disabled = false; }
        return;
      }

      if (name === 'export-all') {
        exportOneBundle();
        return;
      }

      if (name === 'install-app') {
        const p = global.__xzInstallPrompt;
        if (!p) {
          XZ.Sheet.open(
            '<h3 class="sheet__title">安装到桌面</h3>' +
            '<p class="sheet__text">把研习台装成独立应用，从桌面直接打开，没有浏览器地址栏。</p>' +
            '<div class="doc">' +
              '<h4>安卓 / 鸿蒙 · Chrome / Edge</h4>' +
              '<p>右上角「⋮」菜单 → 「安装应用」或「添加到主屏幕」。</p>' +
              '<h4>iOS · Safari</h4>' +
              '<p>底部「分享」按钮 → 「添加到主屏幕」。</p>' +
              '<h4>电脑浏览器</h4>' +
              '<p>地址栏右侧的安装图标，或菜单里的「安装西综研习台」。</p>' +
            '</div>' +
            '<button class="btn btn--block btn--primary mt-3" data-act="install-close">知道了</button>',
            { onMount(panel) {
                panel.addEventListener('click', (e) => {
                  if (e.target.closest('[data-act="install-close"]')) XZ.Sheet.close();
                });
              } }
          );
          return;
        }
        p.prompt();
        p.userChoice.then((r) => {
          Toast.show(r && r.outcome === 'accepted' ? '已安装到桌面' : '已取消', r && r.outcome === 'accepted' ? 'ok' : '');
          global.__xzInstallPrompt = null;
        });
        return;
      }

      if (name === 'import-all') {
        importBundle(app);
        return;
      }

      if (name === 'export-report') {
        XZ.download('xizong-report-' + XZ.dateKey() + '.md', buildReport(), 'text/markdown;charset=utf-8');
        Toast.show('已导出学习报告', 'ok');
        return;
      }

      if (name === 'clear-all') {
        const yes = await XZ.confirmDialog({
          title: '清空全部数据',
          text: '将删除进度、口诀记录、批改历史和设置，无法恢复。建议先导出备份。',
          okText: '确认清空', danger: true
        });
        if (!yes) return;
        Store.clearAll();
        Toast.show('已清空全部数据', 'ok');
        app.refresh();
        return;
      }

      if (name === 'open-theme') { global.XZ.Theme.sheet(app); return; }
      if (name === 'pdf-settings') { global.Reader.pdfSettingsSheet(); return; }
      if (name === 'essay-settings') { global.Writing.settingsSheet(app); return; }
    });
  }

  global.SettingsView = {
    themeSummary, render, mount, buildReport, applyWide, exportBundle: exportOneBundle };

  /* ======================= 统一单文件导出 ======================= */
  function exportOneBundle() {
    XZ.Sheet.open(
      '<h3 class="sheet__title">导出备份</h3>' +
      '<p class="sheet__text">一个 JSON 文件包含全部数据：进度、口诀、设置、批改与草稿，可在任意设备 / 换机时一键恢复。</p>' +
      '<label class="switch-row">' +
        '<input type="checkbox" id="expKeys">' +
        '<span class="switch"></span>' +
        '<span class="switch-row__label">包含 API Key 与服务商密钥</span>' +
      '</label>' +
      '<p class="hint-box mt-2">' + icon('info', 'ico--sm') + '<span>默认不含密钥，更安全。勾选后会把作文批改的服务商 Key 一并导出。</span></p>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="exp-cancel">取消</button>' +
        '<button class="btn btn--block btn--primary" data-act="exp-do">' + icon('download', 'ico--sm') + '导出</button>' +
      '</div>',
      {
        onMount(panel) {
          panel.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.dataset.act === 'exp-cancel') { XZ.Sheet.close(); return; }
            if (b.dataset.act === 'exp-do') {
              const include = !!($('#expKeys', panel) || {}).checked;
              XZ.Sheet.close();
              const bundle = Store.dumpWithKeys(include);
              XZ.download('xizong-studio-backup-' + XZ.dateKey() + '.json', JSON.stringify(bundle, null, 2));
              Toast.show('已导出备份', 'ok');
            }
          });
        }
      }
    );
  }

  /* ======================= 统一单文件导入 ======================= */
  async function importBundle(app) {
    const f = await XZ.pickFile('.json');
    if (!f) return;
    let raw;
    try { raw = JSON.parse(f.text); }
    catch (err) { Toast.show('文件不是有效的 JSON', 'bad'); return; }

    let data;
    try { data = Store.normalize(raw); }
    catch (err) { Toast.show(err.message || '无法识别该文件', 'bad'); return; }

    const yes = await XZ.confirmDialog({
      title: '导入备份',
      text: '「合并」保留现有数据并补充文件记录；「覆盖」会替换全部数据（更彻底，请谨慎）。',
      okText: '合并导入',
      cancelText: '覆盖导入'
    });
    try {
      Store.load(raw, yes);
      /* 旧版备份文件里可能还带着 base64 作文图片：导入后立刻迁移到图片库 */
      try {
        if (global.Writing && typeof global.Writing.migrateLegacyMedia === 'function') {
          global.Writing.migrateLegacyMedia().then(function () {
            try { global.App.refresh(); } catch (e3) {}
          }).catch(function () {});
        }
      } catch (e2) {}
      Toast.show('导入完成', 'ok');
      app.refresh();
      global.App.refresh();
    } catch (err) {
      Toast.show(err.message || '导入失败', 'bad');
    }
  }
})(window);
