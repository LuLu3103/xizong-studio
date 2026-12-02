/* ==========================================================================
   学习转盘模块
   30 扇区抽签 · 倒计时锁定 · 任务栏 · 7/30 天统计 · 导出 PNG
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Store, KEYS, Toast, pageHead } = XZ;

  /* ======================= 转盘配置（纯逻辑） ======================= */
  const WHEEL_SIZE = 30;
  const REST_POSITIONS = [
    { index: 4, minutes: 5 },
    { index: 10, minutes: 10 },
    { index: 16, minutes: 15 },
    { index: 22, minutes: 20 },
    { index: 28, minutes: 30 }
  ];
  const STUDY_MINUTES = [
    10, 15, 20, 25, 30,
    30, 35, 40, 45, 50,
    55, 60, 60, 65, 70,
    75, 80, 85, 90, 95,
    100, 105, 110, 115, 120
  ];

  const SEGMENTS = (function () {
    const restByIndex = {};
    REST_POSITIONS.forEach((p) => { restByIndex[p.index] = p.minutes; });
    const out = [];
    let si = 0;
    for (let i = 0; i < WHEEL_SIZE; i++) {
      if (Object.prototype.hasOwnProperty.call(restByIndex, i)) {
        const m = restByIndex[i];
        out.push({ index: i, type: 'rest', minutes: m, label: '休' + m });
      } else {
        const m = STUDY_MINUTES[si];
        out.push({ index: i, type: 'study', minutes: m, label: m + '′' });
        si++;
      }
    }
    return out;
  })();

  const SEG_DEG = 360 / WHEEL_SIZE;

  /* ======================= 数据 ======================= */
  function getWheelData() {
    const d = Store.get(KEYS.wheel, { days: {} });
    if (!d || typeof d !== 'object') return { days: {} };
    if (!d.days) d.days = {};
    return d;
  }

  function saveWheelData(d) {
    Store.set(KEYS.wheel, d);
    XZ.Cloud.queueSave('wheel', d);
  }

  function todayRecords() {
    const d = getWheelData();
    return d.days[XZ.dateKey()] || [];
  }

  function recordsOf(key) {
    const d = getWheelData();
    return d.days[key] || [];
  }

  function pushRecord(seg) {
    const d = getWheelData();
    const key = XZ.dateKey();
    if (!d.days[key]) d.days[key] = [];
    const rec = {
      id: XZ.uid(),
      type: seg.type,
      minutes: seg.minutes,
      at: Date.now(),
      done: false,
      skipped: false
    };
    /* 抽到学习任务时，从讲义目录随机给一条学习内容建议 */
    if (seg.type === 'study') {
      const s = global.Reader && global.Reader.randomSuggestion
        ? global.Reader.randomSuggestion({ lectureId: 'xizong' })
        : null;
      if (s) {
        const target = s.section || s.chapter;
        rec.suggestion = {
          lectureId: s.lecture.id,
          lecture: s.lecture.name,
          partId: s.part.id,
          part: s.part.name,
          chapter: s.chapter.title,
          title: target.title,
          page: target.page || 1,
          file: target.file || target.srcFile || '',
          srcFile: target.srcFile || target.file || ''
        };
      }
    }
    d.days[key].push(rec);
    saveWheelData(d);
    return rec;
  }

  /* 重新给某条记录换一个学习内容建议 */
  function reshuffleSuggestion(id) {
    const d = getWheelData();
    const key = XZ.dateKey();
    const list = d.days[key] || [];
    const rec = list.find((r) => r.id === id);
    if (!rec || rec.type !== 'study') return null;
    const s = global.Reader && global.Reader.randomSuggestion
      ? global.Reader.randomSuggestion({ lectureId: 'xizong' })
      : null;
    if (!s) return null;
    const target = s.section || s.chapter;
    rec.suggestion = {
      lectureId: s.lecture.id,
      lecture: s.lecture.name,
      partId: s.part.id,
      part: s.part.name,
      chapter: s.chapter.title,
      title: target.title,
      page: target.page || 1,
      file: target.file || target.srcFile || '',
      srcFile: target.srcFile || target.file || ''
    };
    saveWheelData(d);
    return rec.suggestion;
  }

  function updateRecord(id, patch) {
    const d = getWheelData();
    const key = XZ.dateKey();
    const list = d.days[key] || [];
    const rec = list.find((r) => r.id === id);
    if (!rec) return null;
    Object.assign(rec, patch);
    saveWheelData(d);
    return rec;
  }

  function removeRecord(id) {
    const d = getWheelData();
    const key = XZ.dateKey();
    d.days[key] = (d.days[key] || []).filter((r) => r.id !== id);
    saveWheelData(d);
  }

  function clearToday() {
    const d = getWheelData();
    d.days[XZ.dateKey()] = [];
    saveWheelData(d);
  }

  /* ======================= 统计计算 ======================= */
  function summarize(days) {
    let study = 0, rest = 0, doneCount = 0, draws = 0;
    days.forEach((list) => {
      (list || []).forEach((r) => {
        draws++;
        if (r.type === 'study') study += r.minutes; else rest += r.minutes;
        if (r.done) doneCount++;
      });
    });
    return { study: study, rest: rest, done: doneCount, draws: draws };
  }

  function rangeKeys(n) {
    const out = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push(XZ.dateKey(d));
    }
    return out;
  }

  function statsFor(n) {
    const d = getWheelData();
    const keys = rangeKeys(n);
    const days = keys.map((k) => d.days[k] || []);
    return { keys: keys, days: days, sum: summarize(days) };
  }

  /* ======================= 转盘绘制 ======================= */
  let rotation = 0;         // 累计角度
  let spinning = false;
  let lockState = null;     // { recordId, endsAt, timer }

  function polar(cx, cy, r, deg) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function segPath(cx, cy, r, a0, a1) {
    const p0 = polar(cx, cy, r, a0);
    const p1 = polar(cx, cy, r, a1);
    const large = a1 - a0 > 180 ? 1 : 0;
    return 'M' + cx + ' ' + cy + ' L' + p0.x.toFixed(2) + ' ' + p0.y.toFixed(2) +
      ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + p1.x.toFixed(2) + ' ' + p1.y.toFixed(2) + ' Z';
  }

  function wheelSvg() {
    const size = 320;
    const cx = size / 2, cy = size / 2, r = size / 2 - 6;
    let paths = '';
    let labels = '';

    SEGMENTS.forEach((seg, i) => {
      const a0 = i * SEG_DEG;
      const a1 = a0 + SEG_DEG;
      const isRest = seg.type === 'rest';
      const fill = isRest ? 'var(--warn)' : (i % 2 === 0 ? 'var(--b-600)' : 'var(--b-400)');
      paths += '<path d="' + segPath(cx, cy, r, a0, a1) + '" fill="' + fill + '" stroke="#fff" stroke-width="0.9"/>';
      const mid = a0 + SEG_DEG / 2;
      const pos = polar(cx, cy, r * 0.79, mid);
      labels += '<text x="' + pos.x.toFixed(1) + '" y="' + pos.y.toFixed(1) +
        '" transform="rotate(' + mid + ' ' + pos.x.toFixed(1) + ' ' + pos.y.toFixed(1) + ')"' +
        ' text-anchor="middle" dominant-baseline="middle" font-size="10.5" font-weight="700"' +
        ' fill="' + (isRest ? '#8A4B00' : '#fff') + '" style="pointer-events:none">' + seg.label + '</text>';
    });

    return '<svg class="wheel__svg" id="wheelSvg" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<defs><radialGradient id="wheelSheen" cx="35%" cy="28%" r="72%">' +
      '<stop offset="0%" stop-color="#fff" stop-opacity="0.28"/>' +
      '<stop offset="100%" stop-color="#fff" stop-opacity="0"/>' +
      '</radialGradient></defs>' +
      '<g id="wheelRot" style="transform:rotate(0deg);transform-origin:' + cx + 'px ' + cy + 'px">' +
      paths + labels +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#wheelSheen)" pointer-events="none"/>' +
      '</g>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.95)" stroke-width="5"/>' +
      '</svg>';
  }

  /* ======================= 渲染 ======================= */
  function render() {
    const recs = todayRecords();
    const sum = summarize([recs]);
    const lock = activeLock();

    return '' +
      pageHead({
        title: '学习转盘',
        icon: 'wheel',
        actions:
          '<button class="icon-btn" data-act="wheel-stats" title="统计图表" aria-label="统计图表">' + icon('chart') + '</button>',
        sub: '抽签决定今天的学习时长 · 已学 ' + XZ.fmtMinutes(sum.study),
        full: true
      }) +

      '<div class="stack">' +
        currentFocusHtml(lock, recs) +
        '<section class="card card--pad wheel-card">' +
          '<div class="wheel__stage">' +
            '<div class="wheel__pointer" aria-hidden="true">' +
              '<svg viewBox="0 0 24 32"><path d="M12 31L1.5 12.5A12 12 0 1 1 22.5 12.5z" fill="var(--b-700)"/><circle cx="12" cy="11" r="4.6" fill="#fff"/></svg>' +
            '</div>' +
            wheelSvg() +
            '<button class="wheel__hub" data-act="spin" aria-label="抽取任务">' +
              '<span>' + icon('zap', 'ico--sm') + '</span>' +
              '<b>' + (spinning ? '转动中' : '抽取') + '</b>' +
            '</button>' +
          '</div>' +
          '<div class="wheel__status" id="wheelStatus">' + statusHtml(lock, sum) + '</div>' +
        '</section>' +

        '<section class="card card--pad">' +
          '<div class="card__head">' +
            '<h2 class="card__title">' + icon('list', 'ico--sm') + '今日任务栏</h2>' +
            '<div class="row-flex" style="gap:6px">' +
              '<button class="btn btn--sm btn--ghost" data-act="wheel-history">历史</button>' +
              '<button class="btn btn--sm btn--ghost" data-act="clear-today">清空</button>' +
            '</div>' +
          '</div>' +
          (recs.length ? '<div class="wheel-tasks">' + recs.map(taskItemHtml).join('') + '</div>'
                       : '<div class="empty" style="padding:28px 12px">' +
                           '<div class="empty__icon">' + icon('wheel', 'ico--lg') + '</div>' +
                           '<div class="empty__title">今天还没抽过</div>' +
                           '<div class="empty__text">点转盘中央开始抽签</div>' +
                         '</div>') +
        '</section>' +

        '<section class="card card--pad">' +
          '<div class="card__head">' +
            '<h2 class="card__title">' + icon('chart', 'ico--sm') + '近 7 天</h2>' +
            '<span class="card__hint">学习 / 休息时长</span>' +
          '</div>' +
          '<div id="miniChart">' + miniChartHtml(statsFor(7)) + '</div>' +
        '</section>' +
      '</div>';
  }

  function statusHtml(lock, sum) {
    if (lock) {
      return '<div class="lock-pill">' +
        icon('clock', 'ico--sm') +
        '<span>学习中 · 剩余 <b class="num" id="lockCountdown">' + lock.remainText + '</b></span>' +
      '</div>';
    }
    if (!sum.draws) return '<span class="text-muted text-sm">抽到学习任务后需完成倒计时才能再抽</span>';
    return '<span class="text-muted text-sm">今日共抽 ' + sum.draws + ' 次 · 完成 ' + sum.done + ' 项</span>';
  }

  /* 常驻「本次学习」卡片：抽到学习后固定在页面顶部，
     倒计时 / 建议内容一直可见，不再用弹窗遮挡转盘。 */
  function currentFocusHtml(lock, recs) {
    if (!lock || lock.done) return '';
    const rid = lock.recordId || lock.id;
    const rec = (recs || []).find((r) => r.id === rid);
    if (!rec) return '';
    const sug = rec.suggestion;
    const sugHtml = sug
      ? '<div class="focus__sug">' +
          '<span class="focus__sug-tag">' + escapeHtml(sug.part) + '</span>' +
          '<span class="focus__sug-ch">' + escapeHtml(sug.chapter) + '</span>' +
          '<span class="focus__sug-title">' + escapeHtml(sug.title) + '</span>' +
          '<span class="focus__sug-page num">P' + sug.page + '</span>' +
        '</div>' +
        '<div class="focus__acts">' +
          '<button class="btn btn--sm" data-act="focus-open">' + icon('external', 'ico--sm') + '新标签看讲义</button>' +
          '<button class="btn btn--sm btn--ghost" data-act="focus-reshuffle">' + icon('refresh', 'ico--sm') + '换一个</button>' +
        '</div>'
      : '<p class="focus__nosug">暂时没有可推荐的讲义条目</p>';

    return '<section class="card focus-card" id="focusCard">' +
      '<div class="focus__top">' +
        '<span class="focus__badge">' + icon('flame', 'ico--sm') + '本次学习</span>' +
        '<span class="focus__total num">共 ' + XZ.fmtMinutes(rec.minutes) + '</span>' +
      '</div>' +
      '<div class="focus__timer">' +
        '<b class="num" id="lockCountdown">' + lock.remainText + '</b>' +
        '<span>剩余</span>' +
      '</div>' +
      '<div class="focus__bar"><span id="lockBar" style="width:' + (lock.percent || 0) + '%"></span></div>' +
      sugHtml +
    '</section>';
  }

  function taskItemHtml(r) {
    const isRest = r.type === 'rest';
    const label = isRest ? '休息 ' + r.minutes + ' 分钟' : '学习 ' + XZ.fmtMinutes(r.minutes);
    const stateCls = r.done ? ' is-done' : (r.skipped ? ' is-skipped' : '');
    const sug = (!isRest && r.suggestion) ? r.suggestion : null;
    return '<div class="wtask' + stateCls + '" data-rec="' + r.id + '">' +
      '<button class="check' + (r.done ? ' is-on' : '') + '" data-act="toggle-rec" role="checkbox" aria-checked="' + !!r.done + '">' +
        '<svg viewBox="0 0 24 24"><path d="M4.5 12.5l5 5L20 6.5"/></svg>' +
      '</button>' +
      '<span class="wtask__main">' +
        '<span class="wtask__title">' + label + '</span>' +
        '<span class="wtask__meta">' + XZ.fmtTime(r.at) + (r.skipped ? ' · 已跳过' : '') + '</span>' +
        (sug ? '<span class="wtask__sug">' +
            '<span class="wtask__sug-tag">' + escapeHtml(sug.part) + '</span>' +
            '<span class="wtask__sug-text">' + escapeHtml(sug.title) + '</span>' +
          '</span>' : '') +
      '</span>' +
      '<span class="badge ' + (isRest ? 'badge--rest' : 'badge--ok') + '">' + (isRest ? '休息' : '学习') + '</span>' +
      (sug ? '<button class="btn btn--sm btn--ghost" data-act="open-sug" title="打开讲义">' + icon('book', 'ico--sm') + '</button>' +
             '<button class="icon-btn icon-btn--plain wtask__del" data-act="reshuffle-sug" title="换一个建议" aria-label="换一个建议">' + icon('refresh', 'ico--sm') + '</button>' : '') +
      (isRest && !r.skipped && !r.done ? '<button class="btn btn--sm btn--ghost" data-act="skip-rec">跳过</button>' : '') +
      '<button class="icon-btn icon-btn--plain wtask__del" data-act="del-rec" aria-label="删除">' + icon('close', 'ico--sm') + '</button>' +
    '</div>';
  }

  /* ---------------- 迷你柱状图 ---------------- */
  function miniChartHtml(st) {
    const max = Math.max(60, ...st.days.map((list) => (list || []).reduce((a, r) => a + (r.type === 'study' ? r.minutes : 0), 0)));
    const bars = st.keys.map((k, i) => {
      const list = st.days[i] || [];
      const study = list.reduce((a, r) => a + (r.type === 'study' ? r.minutes : 0), 0);
      const h = Math.max(study > 0 ? 4 : 2, (study / max) * 100);
      const d = new Date(k.replace(/-/g, '/'));
      const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
      const isToday = k === XZ.dateKey();
      return '<div class="mbar' + (isToday ? ' is-today' : '') + '" title="' + k + '：' + XZ.fmtMinutes(study) + '">' +
        '<div class="mbar__track"><div class="mbar__fill" style="height:' + h + '%"></div></div>' +
        '<span class="mbar__label">' + wd + '</span>' +
      '</div>';
    }).join('');
    return '<div class="mbars">' + bars + '</div>' +
      '<div class="row-flex row-flex--between mt-2 text-sm text-muted">' +
        '<span>学习 <b class="num" style="color:var(--ink)">' + XZ.fmtMinutes(st.sum.study) + '</b></span>' +
        '<span>休息 <b class="num" style="color:var(--ink)">' + XZ.fmtMinutes(st.sum.rest) + '</b></span>' +
        '<span>完成 <b class="num" style="color:var(--ink)">' + st.sum.done + '</b></span>' +
      '</div>';
  }

  /* ======================= 抽取逻辑 ======================= */
  function activeLock() {
    const d = getWheelData();
    const lockRaw = d.lock;
    if (!lockRaw) return null;
    const recs = todayRecords();
    const rec = recs.find((r) => r.id === lockRaw.id);
    if (!rec || rec.done) {
      /* 已完成或记录被删除 → 解除锁定 */
      if (!rec) { delete d.lock; saveWheelData(d); }
      return null;
    }
    const total = (rec.minutes || 1) * 60000;
    const remain = lockRaw.endsAt - Date.now();
    if (remain <= 0) {
      return { recordId: lockRaw.id, remainText: '00:00', done: true, percent: 100 };
    }
    const percent = Math.min(100, Math.max(0, Math.round(((total - remain) / total) * 100)));
    return { recordId: lockRaw.id, remainText: fmtRemain(remain), endsAt: lockRaw.endsAt, percent: percent };
  }

  function fmtRemain(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    if (m >= 60) {
      const h = Math.floor(m / 60);
      return h + ':' + XZ.pad2(m % 60) + ':' + XZ.pad2(s);
    }
    return XZ.pad2(m) + ':' + XZ.pad2(s);
  }

  function spin() {
    if (spinning) return;
    const lock = activeLock();
    if (lock && !lock.done) {
      Toast.show('学习倒计时还没结束，先专注一会儿', 'bad');
      return;
    }

    spinning = true;
    const rot = $('#wheelRot');
    const hub = $('.wheel__hub');
    if (hub) hub.innerHTML = '<span>' + icon('zap', 'ico--sm') + '</span><b>转动中</b>';

    const targetIdx = Math.floor(Math.random() * WHEEL_SIZE);
    /* 指针在正上方，扇区 i 的中心角为 (i+0.5)*SEG_DEG */
    const turns = 5 + Math.floor(Math.random() * 3);
    const targetDeg = 360 - (targetIdx + 0.5) * SEG_DEG;
    const current = ((rotation % 360) + 360) % 360;
    const delta = turns * 360 + ((targetDeg - current + 360) % 360);
    rotation = current + delta;

    if (rot) {
      rot.style.transition = 'transform 4.1s cubic-bezier(0.16, 0.9, 0.16, 1)';
      rot.style.transform = 'rotate(' + rotation + 'deg)';
    }

    setTimeout(() => {
      spinning = false;
      const seg = SEGMENTS[targetIdx];
      const rec = pushRecord(seg);
      if (seg.type === 'study') {
        const d = getWheelData();
        d.lock = { id: rec.id, endsAt: Date.now() + seg.minutes * 60000 };
        saveWheelData(d);
      }
      global.App.refresh();
      Toast.show(seg.type === 'study' ? '抽到学习 ' + XZ.fmtMinutes(seg.minutes) + '，开始专注！' : '抽到休息 ' + seg.minutes + ' 分钟，放松一下', 'ok');
      startTicker();
      /* 抽到学习任务 → 建议已显示在页面顶部「本次学习」卡片中，不再弹窗遮挡 */
    }, 4200);
  }

  /* ---------------- 学习内容建议弹层 ---------------- */
  function showSuggestionSheet(rec) {
    const sug = rec.suggestion;
    const body = sug
      ? '<div class="sug-card">' +
          '<div class="sug-card__head">' +
            '<span class="badge badge--ok">' + escapeHtml(sug.part) + '</span>' +
            '<span class="sug-card__page num">P' + sug.page + '</span>' +
          '</div>' +
          '<div class="sug-card__chapter">' + escapeHtml(sug.chapter) + '</div>' +
          '<div class="sug-card__title">' + escapeHtml(sug.title) + '</div>' +
        '</div>'
      : '<div class="hint-box">' + icon('info', 'ico--sm') + '<span>暂时没有可推荐的讲义条目</span></div>';

    XZ.Sheet.open(
      '<h3 class="sheet__title">抽到学习 ' + XZ.fmtMinutes(rec.minutes) + '</h3>' +
      '<p class="sheet__text">从讲义目录随机挑了一条内容，按这个开始吧：</p>' +
      body +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="sug-reshuffle">' + icon('refresh', 'ico--sm') + '换一个</button>' +
        '<button class="btn btn--block btn--primary" data-act="sug-open"' + (sug ? '' : ' disabled') + '>' +
          icon('book', 'ico--sm') + '打开讲义</button>' +
      '</div>',
      {
        onMount(panel) {
          panel.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.dataset.act === 'sug-reshuffle') {
              const next = reshuffleSuggestion(rec.id);
              if (next) {
                rec.suggestion = next;
                showSuggestionSheet(rec);
                global.App.refresh();
              } else {
                Toast.show('没有更多建议了');
              }
              return;
            }
            if (b.dataset.act === 'sug-open') {
              openSuggestion(rec);
              return;
            }
          });
        }
      }
    );
  }

  function openSuggestion(rec) {
    const sug = rec.suggestion;
    if (!sug) { Toast.show('这条记录还没有学习建议'); return; }
    const entry = { file: sug.file, srcFile: sug.srcFile };
    const url = global.Reader.pageUrl(entry, sug.page);
    if (!url) { Toast.show('请先在设置里配置讲义 PDF 源', 'bad'); return; }
    openInNewTab(url);
    Toast.show('已在新标签打开讲义 P' + sug.page, 'ok');
  }

  /* 打开讲义：统一走 XZ.openUrl，APK 内会按「外链打开方式」设置选浏览器 */
  function openInNewTab(url) {
    XZ.openUrl(url);
  }

  /* ---------------- 倒计时 ticker ---------------- */
  let ticker = null;
  function startTicker() {
    stopTicker();
    ticker = setInterval(() => {
      const node = $('#lockCountdown');
      if (!node) { stopTicker(); return; }
      const lock = activeLock();
      if (!lock || lock.done) {
        node.textContent = '00:00';
        stopTicker();
        global.App.refresh();
        Toast.show('倒计时结束，可以再抽一次了', 'ok');
        return;
      }
      node.textContent = lock.remainText;
      const bar = $('#lockBar');
      if (bar) bar.style.width = lock.percent + '%';
    }, 1000);
  }
  function stopTicker() { if (ticker) { clearInterval(ticker); ticker = null; } }

  /* ======================= 统计面板 ======================= */
  function statsSheet() {
    const s7 = statsFor(7);
    const s30 = statsFor(30);
    const totalStudy = s30.sum.study;
    const avg = Math.round(totalStudy / 30);
    const streak = calcStreak();

    XZ.Sheet.open(
      '<h3 class="sheet__title">学习统计</h3>' +
      '<div class="segmented mb-2" id="statRange" role="tablist">' +
        '<button class="segmented__btn is-active" data-range="7">近 7 天</button>' +
        '<button class="segmented__btn" data-range="30">近 30 天</button>' +
      '</div>' +
      '<div id="statChart"></div>' +
      '<div class="divider"></div>' +
      '<div class="stat-row">' +
        '<div class="stat"><div class="stat__num num">' + XZ.fmtMinutes(totalStudy) + '</div><div class="stat__label">30 天学习</div></div>' +
        '<div class="stat"><div class="stat__num num">' + XZ.fmtMinutes(avg) + '</div><div class="stat__label">日均</div></div>' +
        '<div class="stat"><div class="stat__num num">' + streak + '<small>天</small></div><div class="stat__label">连续打卡</div></div>' +
      '</div>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="export-png">' + icon('download', 'ico--sm') + '保存图表</button>' +
        '<button class="btn btn--block" data-act="export-json">' + icon('upload', 'ico--sm') + '导出数据</button>' +
      '</div>',
      {
        onMount(panel) {
          const paint = (n) => {
            const st = statsFor(n);
            $('#statChart', panel).innerHTML = bigChartHtml(st);
          };
          paint(7);
          panel.addEventListener('click', (e) => {
            const rb = e.target.closest('[data-range]');
            if (rb) {
              $$('.segmented__btn', panel).forEach((b) => b.classList.toggle('is-active', b === rb));
              paint(Number(rb.dataset.range));
              return;
            }
            const act = e.target.closest('[data-act]');
            if (!act) return;
            if (act.dataset.act === 'export-png') {
              const n = Number(($('.segmented__btn.is-active', panel) || {}).dataset ? $('.segmented__btn.is-active', panel).dataset.range : 7) || 7;
              exportChartPng(statsFor(n));
            }
            if (act.dataset.act === 'export-json') {
              XZ.download('xizong-wheel-' + XZ.dateKey() + '.json',
                JSON.stringify(getWheelData(), null, 2));
              Toast.show('已导出转盘数据', 'ok');
            }
          });
        }
      }
    );
  }

  function bigChartHtml(st) {
    const n = st.keys.length;
    const max = Math.max(60, ...st.days.map((list) => (list || []).reduce((a, r) => a + (r.type === 'study' ? r.minutes : 0), 0)));
    const bars = st.keys.map((k, i) => {
      const list = st.days[i] || [];
      const study = list.reduce((a, r) => a + (r.type === 'study' ? r.minutes : 0), 0);
      const rest = list.reduce((a, r) => a + (r.type === 'rest' ? r.minutes : 0), 0);
      const h = (study / max) * 100;
      const rh = (rest / max) * 100;
      const d = new Date(k.replace(/-/g, '/'));
      const showLabel = n <= 7 || i % 5 === 0 || i === n - 1;
      return '<div class="bigbar">' +
        '<div class="bigbar__track">' +
          '<div class="bigbar__rest" style="height:' + rh + '%"></div>' +
          '<div class="bigbar__study" style="height:' + Math.max(study > 0 ? 2 : 0, h) + '%"></div>' +
        '</div>' +
        '<span class="bigbar__label">' + (showLabel ? (d.getMonth() + 1) + '/' + d.getDate() : '') + '</span>' +
      '</div>';
    }).join('');
    return '<div class="bigbars" data-n="' + n + '">' + bars + '</div>' +
      '<div class="row-flex row-flex--between mt-2 text-sm text-muted">' +
        '<span><i class="dot dot--study"></i>学习 <b class="num">' + XZ.fmtMinutes(st.sum.study) + '</b></span>' +
        '<span><i class="dot dot--rest"></i>休息 <b class="num">' + XZ.fmtMinutes(st.sum.rest) + '</b></span>' +
        '<span>完成 <b class="num">' + st.sum.done + '</b> 项</span>' +
      '</div>';
  }

  function calcStreak() {
    const d = getWheelData();
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const key = XZ.dateKey(new Date(Date.now() - i * 86400000));
      const list = d.days[key] || [];
      const has = list.some((r) => r.type === 'study' && (r.done || r.minutes > 0));
      if (has) n++;
      else if (i > 0) break;
      else continue;
    }
    return n;
  }

  /* 用 canvas 生成 PNG */
  function exportChartPng(st) {
    const n = st.keys.length;
    const W = 900, H = 480, padL = 56, padR = 32, padT = 78, padB = 52;
    const cw = W - padL - padR;
    const ch = H - padT - padB;
    const max = Math.max(60, ...st.days.map((list) => (list || []).reduce((a, r) => a + (r.type === 'study' ? r.minutes : 0), 0)));

    const cvs = document.createElement('canvas');
    cvs.width = W * 2; cvs.height = H * 2;
    const ctx = cvs.getContext('2d');
    ctx.scale(2, 2);

    /* 背景 */
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#FFFFFF');
    bg.addColorStop(1, '#F7FAFF');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    /* 标题 */
    ctx.fillStyle = '#0B1220';
    ctx.font = '700 24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('学习统计 · 近 ' + n + ' 天', padL, 44);
    ctx.fillStyle = '#8A97AC';
    ctx.font = '500 14px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('学习 ' + XZ.fmtMinutes(st.sum.study) + ' · 休息 ' + XZ.fmtMinutes(st.sum.rest) + ' · 完成 ' + st.sum.done + ' 项', padL, 66);

    /* 网格 */
    ctx.strokeStyle = 'rgba(19,42,84,0.07)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (ch / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillStyle = '#A9B4C6';
      ctx.font = '500 11px -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round((max / 4) * (4 - i)) + '′', padL - 8, y + 4);
    }

    /* 柱子 */
    const gap = cw / n;
    const bw = Math.max(4, Math.min(38, gap * 0.58));
    st.keys.forEach((k, i) => {
      const list = st.days[i] || [];
      const study = list.reduce((a, r) => a + (r.type === 'study' ? r.minutes : 0), 0);
      const rest = list.reduce((a, r) => a + (r.type === 'rest' ? r.minutes : 0), 0);
      const x = padL + gap * i + (gap - bw) / 2;
      const hStudy = (study / max) * ch;
      const hRest = (rest / max) * ch;

      if (hStudy > 0) {
        const g = ctx.createLinearGradient(0, padT + ch - hStudy, 0, padT + ch);
        const th = (global.XZ.Theme && global.XZ.Theme.accent) || null;
        g.addColorStop(0, th ? th(400) : '#6F9EFF');
        g.addColorStop(1, th ? th(600) : '#2563EB');
        ctx.fillStyle = g;
        roundRect(ctx, x, padT + ch - hStudy, bw, hStudy, Math.min(5, bw / 2));
        ctx.fill();
      }
      if (hRest > 0) {
        ctx.fillStyle = 'rgba(255, 196, 107, 1)';
        roundRect(ctx, x, padT + ch - hStudy - hRest - 2, bw, hRest, Math.min(5, bw / 2));
        ctx.fill();
      }

      const d = new Date(k.replace(/-/g, '/'));
      if (n <= 7 || i % 5 === 0 || i === n - 1) {
        ctx.fillStyle = '#8A97AC';
        ctx.font = '500 11px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText((d.getMonth() + 1) + '/' + d.getDate(), x + bw / 2, H - padB + 20);
      }
    });

    cvs.toBlob((blob) => {
      if (!blob) { Toast.show('图表生成失败', 'bad'); return; }
      XZ.download('xizong-chart-' + XZ.dateKey() + '.png', blob);
      Toast.show('图表已保存', 'ok');
    }, 'image/png');
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /* ======================= 历史面板 ======================= */
  function historySheet() {
    const d = getWheelData();
    const keys = Object.keys(d.days || {}).sort().reverse().slice(0, 40);
    if (!keys.length) {
      XZ.Sheet.open('<h3 class="sheet__title">历史记录</h3><div class="empty"><div class="empty__title">还没有记录</div></div>');
      return;
    }
    const html = keys.map((k) => {
      const list = d.days[k] || [];
      const sum = summarize([list]);
      return '<div class="hist-row">' +
        '<div class="hist-row__head">' +
          '<b>' + XZ.fmtDateLabel(k) + '</b>' +
          '<span class="text-sm text-muted">学习 ' + XZ.fmtMinutes(sum.study) + ' · 休息 ' + XZ.fmtMinutes(sum.rest) + ' · ' + sum.draws + ' 次</span>' +
        '</div>' +
        '<div class="wrap-flex">' + list.map((r) => '<span class="badge ' + (r.type === 'rest' ? 'badge--rest' : 'badge--muted') + '">' +
          (r.type === 'rest' ? '休' : '学') + r.minutes + '′' + (r.done ? ' ✓' : '') + '</span>').join('') + '</div>' +
      '</div>';
    }).join('');
    XZ.Sheet.open('<h3 class="sheet__title">历史记录</h3><div class="stack stack--sm">' + html + '</div>');
  }

  /* ======================= 挂载 ======================= */
  function mount(root, app) {
    /* 进入页面时若有进行中的学习锁，恢复倒计时刷新 */
    if (activeLock()) startTicker();

    root.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.dataset.act;

      if (name === 'spin') { spin(); return; }
      if (name === 'wheel-stats') { statsSheet(); return; }
      if (name === 'wheel-history') { historySheet(); return; }

      if (name === 'clear-today') {
        if (!todayRecords().length) { Toast.show('今天还没有记录'); return; }
        XZ.confirmDialog({ title: '清空今日记录', text: '将删除今天的全部抽签记录，不可恢复。', okText: '清空', danger: true })
          .then((yes) => {
            if (!yes) return;
            clearToday();
            const d = getWheelData(); delete d.lock; saveWheelData(d);
            app.refresh();
            Toast.show('已清空今日记录', 'ok');
          });
        return;
      }

      const row = act.closest('[data-rec]');
      const id = row && row.dataset.rec;

      if (name === 'toggle-rec' && id) {
        const recs = todayRecords();
        const rec = recs.find((r) => r.id === id);
        if (!rec) return;
        updateRecord(id, { done: !rec.done });
        const d = getWheelData();
        if (d.lock && d.lock.id === id && !rec.done) delete d.lock;
        app.refresh();
        return;
      }

      if (name === 'skip-rec' && id) {
        updateRecord(id, { skipped: true });
        app.refresh();
        Toast.show('已跳过休息');
        return;
      }

      if (name === 'open-sug' && id) {
        const rec = todayRecords().find((r) => r.id === id);
        if (rec) openSuggestion(rec);
        return;
      }

      if (name === 'reshuffle-sug' && id) {
        const next = reshuffleSuggestion(id);
        if (next) {
          app.refresh();
          Toast.show('已换一个：' + next.title, 'ok');
        } else {
          Toast.show('没有更多建议了');
        }
        return;
      }

      /* 顶部「本次学习」卡片 */
      if (name === 'focus-open') {
        const lock = activeLock();
        const rec = lock && todayRecords().find((r) => r.id === lock.recordId);
        if (rec) openSuggestion(rec);
        return;
      }

      if (name === 'focus-reshuffle') {
        const lock = activeLock();
        if (!lock) return;
        const next = reshuffleSuggestion(lock.recordId);
        if (next) {
          app.refresh();
          startTicker();
          Toast.show('已换一个：' + next.title, 'ok');
        } else {
          Toast.show('没有更多建议了');
        }
        return;
      }

      if (name === 'del-rec' && id) {
        removeRecord(id);
        const d = getWheelData();
        if (d.lock && d.lock.id === id) delete d.lock;
        app.refresh();
        return;
      }
    });

    startTicker();
  }

  global.Wheel = {
    render, mount,
    SEGMENTS, statsFor, getWheelData, saveWheelData, summarize, calcStreak,
    statsSheet, historySheet,
    showSuggestionSheet, reshuffleSuggestion
  };
})(window);
