/* ==========================================================================
   分享海报模块
   Canvas 生成 PNG · 多套模板配色 · 含进度 / 时长 / 连续打卡
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Toast, Settings } = XZ;

  /* ======================= 配色主题 ======================= */
  const THEMES = {
    ocean: {
      name: '深海蓝',
      from: '#1E40AF', mid: '#2563EB', to: '#6F9EFF',
      accent: '#93C5FD',
      text: '#FFFFFF', sub: 'rgba(255,255,255,0.76)',
      card: 'rgba(255,255,255,0.14)', cardLine: 'rgba(255,255,255,0.22)',
      ringTrack: 'rgba(255,255,255,0.22)', ringFill: '#FFFFFF',
      bg: '#F5F7FB'
    },
    aurora: {
      name: '极光青',
      from: '#0E7490', mid: '#0891B2', to: '#5EEAD4',
      accent: '#A5F3FC',
      text: '#FFFFFF', sub: 'rgba(255,255,255,0.78)',
      card: 'rgba(255,255,255,0.15)', cardLine: 'rgba(255,255,255,0.24)',
      ringTrack: 'rgba(255,255,255,0.22)', ringFill: '#FFFFFF',
      bg: '#F2FBFD'
    },
    dusk: {
      name: '暮光紫',
      from: '#3730A3', mid: '#6366F1', to: '#A78BFA',
      accent: '#DDD6FE',
      text: '#FFFFFF', sub: 'rgba(255,255,255,0.78)',
      card: 'rgba(255,255,255,0.14)', cardLine: 'rgba(255,255,255,0.22)',
      ringTrack: 'rgba(255,255,255,0.22)', ringFill: '#FFFFFF',
      bg: '#F7F5FF'
    },
    mint: {
      name: '薄荷白',
      from: '#EFF6FF', mid: '#DBEAFE', to: '#BFDBFE',
      accent: '#2563EB',
      text: '#0B1220', sub: 'rgba(11,18,32,0.62)',
      card: 'rgba(255,255,255,0.86)', cardLine: 'rgba(37,99,235,0.16)',
      ringTrack: 'rgba(37,99,235,0.14)', ringFill: '#2563EB',
      bg: '#FFFFFF'
    },
    sunset: {
      name: '暖阳橙',
      from: '#B45309', mid: '#F59E0B', to: '#FCD34D',
      accent: '#FEF3C7',
      text: '#FFFFFF', sub: 'rgba(255,255,255,0.8)',
      card: 'rgba(255,255,255,0.16)', cardLine: 'rgba(255,255,255,0.26)',
      ringTrack: 'rgba(255,255,255,0.24)', ringFill: '#FFFFFF',
      bg: '#FFFBF3'
    }
  };

  const state = { theme: 'ocean', style: 'ring', includeEssay: true };

  /* ======================= 取数 ======================= */
  function collect() {
    const total = global.Board.grandTotal();
    const done = global.Board.grandDone();
    const pct = total ? Math.round((done / total) * 100) : 0;
    const st30 = global.Wheel.statsFor(30);
    const st7 = global.Wheel.statsFor(7);
    const today = global.Wheel.getWheelData().days[XZ.dateKey()] || [];
    const todaySum = global.Wheel.summarize([today]);
    const streak = calcStreak();
    const sets = Object.keys(global.Board.DATASETS).map((k) => {
      const ds = global.Board.DATASETS[k];
      const idx = global.Board.INDEXES[k];
      const dn = global.Board.doneTotalOf(k);
      return {
        name: ds.name,
        done: dn,
        total: idx.total,
        pct: idx.total ? Math.round((dn / idx.total) * 100) : 0
      };
    });
    const hist = global.Writing.essayStore().history;
    return {
      total, done, pct,
      study30: st30.sum.study,
      study7: st7.sum.study,
      todayStudy: todaySum.study,
      streak, sets,
      essays: hist.length,
      lastEssay: hist[0] || null
    };
  }

  function calcStreak() {
    const d = global.Wheel.getWheelData();
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const key = XZ.dateKey(new Date(Date.now() - i * 86400000));
      const list = d.days[key] || [];
      const has = list.some((r) => r.type === 'study' && (r.done || r.minutes > 0));
      if (has) n++;
      else if (i > 0) break;
    }
    return n;
  }

  /* ======================= 绘制 ======================= */
  const W = 1080, H = 1440;

  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawPoster(themeKey, style) {
    const t = THEMES[themeKey] || THEMES.ocean;
    const d = collect();
    const cvs = document.createElement('canvas');
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext('2d');

    /* ---- 背景 ---- */
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, t.from);
    bg.addColorStop(0.52, t.mid);
    bg.addColorStop(1, t.to);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    /* 柔光装饰 */
    const g1 = ctx.createRadialGradient(W * 0.16, H * 0.06, 0, W * 0.16, H * 0.06, W * 0.62);
    g1.addColorStop(0, 'rgba(255,255,255,0.20)');
    g1.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(W * 0.92, H * 0.96, 0, W * 0.92, H * 0.96, W * 0.58);
    g2.addColorStop(0, 'rgba(255,255,255,0.16)');
    g2.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    /* 细网格纹理 */
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();

    const FONT = '"PingFang SC","Microsoft YaHei",-apple-system,sans-serif';
    const NUM = '"SF Mono",Consolas,monospace';

    /* ---- 顶部品牌 ---- */
    ctx.fillStyle = t.text;
    ctx.textAlign = 'left';
    ctx.font = '600 30px ' + FONT;
    ctx.fillText('西综研习台', 84, 116);

    ctx.fillStyle = t.sub;
    ctx.font = '400 24px ' + FONT;
    const dt = new Date();
    ctx.fillText(dt.getFullYear() + '.' + XZ.pad2(dt.getMonth() + 1) + '.' + XZ.pad2(dt.getDate()), 84, 158);

    /* 右上角小圆标 */
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = t.cardLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W - 108, 122, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = t.text;
    ctx.font = '700 26px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('西', W - 108, 132);
    ctx.restore();

    /* ---- 主标题 ---- */
    ctx.textAlign = 'left';
    ctx.fillStyle = t.text;
    ctx.font = '700 76px ' + FONT;
    ctx.fillText('今日学习', 84, 300);

    ctx.fillStyle = t.sub;
    ctx.font = '400 28px ' + FONT;
    const subLine = d.todayStudy > 0
      ? '已专注 ' + XZ.fmtMinutes(d.todayStudy) + (d.streak > 0 ? ' · 连续 ' + d.streak + ' 天' : '')
      : '保持节奏，日拱一卒';
    ctx.fillText(subLine, 84, 348);

    /* ---- 主体：环形 或 大数字 ---- */
    const bodyTop = 420;

    if (style === 'ring') {
      /* 大环形进度 */
      const cx = 300, cy = bodyTop + 250, r = 190;
      ctx.save();
      ctx.lineWidth = 34;
      ctx.strokeStyle = t.ringTrack;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = t.ringFill;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (d.pct / 100));
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = t.text;
      ctx.textAlign = 'center';
      ctx.font = '700 96px ' + NUM;
      ctx.fillText(String(d.pct), cx, cy + 18);
      ctx.font = '600 30px ' + FONT;
      ctx.fillStyle = t.sub;
      ctx.fillText('%', cx, cy + 66);

      /* 右侧数据 */
      ctx.textAlign = 'left';
      const rows = [
        { k: '任务完成', v: d.done + ' / ' + d.total },
        { k: '近 30 天', v: XZ.fmtMinutes(d.study30) },
        { k: '连续打卡', v: d.streak + ' 天' }
      ];
      rows.forEach((row, i) => {
        const y = bodyTop + 130 + i * 116;
        ctx.fillStyle = t.sub;
        ctx.font = '400 26px ' + FONT;
        ctx.fillText(row.k, 580, y);
        ctx.fillStyle = t.text;
        ctx.font = '700 44px ' + NUM;
        ctx.fillText(row.v, 580, y + 48);
      });
    } else {
      /* 大数字风格 */
      ctx.textAlign = 'left';
      ctx.fillStyle = t.text;
      ctx.font = '700 200px ' + NUM;
      ctx.fillText(String(d.pct), 84, bodyTop + 200);
      ctx.font = '600 48px ' + FONT;
      ctx.fillStyle = t.sub;
      ctx.fillText('% 完成', 84 + ctx.measureText(String(d.pct)).width + 20, bodyTop + 200);

      ctx.fillStyle = t.text;
      ctx.font = '700 56px ' + NUM;
      ctx.fillText(d.done + ' / ' + d.total, 84, bodyTop + 300);
      ctx.fillStyle = t.sub;
      ctx.font = '400 28px ' + FONT;
      ctx.fillText('已完成任务', 84, bodyTop + 344);

      const chips = [
        '近 30 天 ' + XZ.fmtMinutes(d.study30),
        '连续 ' + d.streak + ' 天',
        d.essays + ' 篇批改'
      ];
      let cxp = 84;
      chips.forEach((c) => {
        ctx.font = '600 26px ' + FONT;
        const w = ctx.measureText(c).width + 52;
        ctx.fillStyle = t.card;
        rr(ctx, cxp, bodyTop + 380, w, 60, 30);
        ctx.fill();
        ctx.strokeStyle = t.cardLine;
        ctx.lineWidth = 1.5;
        rr(ctx, cxp, bodyTop + 380, w, 60, 30);
        ctx.stroke();
        ctx.fillStyle = t.text;
        ctx.fillText(c, cxp + 26, bodyTop + 418);
        cxp += w + 16;
      });
    }

    /* ---- 讲义进度卡片 ---- */
    const cardY = 1000;
    ctx.fillStyle = t.card;
    rr(ctx, 84, cardY, W - 168, 232, 36);
    ctx.fill();
    ctx.strokeStyle = t.cardLine;
    ctx.lineWidth = 2;
    rr(ctx, 84, cardY, W - 168, 232, 36);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = t.sub;
    ctx.font = '600 24px ' + FONT;
    ctx.fillText('讲义进度', 124, cardY + 58);

    d.sets.forEach((s, i) => {
      const y = cardY + 106 + i * 62;
      ctx.fillStyle = t.text;
      ctx.font = '600 26px ' + FONT;
      ctx.fillText(s.name, 124, y + 8);

      /* 进度条 */
      const barX = 340, barW = W - 168 - 340 - 120;
      ctx.fillStyle = t.ringTrack;
      rr(ctx, barX, y - 8, barW, 14, 7);
      ctx.fill();
      ctx.fillStyle = t.ringFill;
      rr(ctx, barX, y - 8, Math.max(6, barW * (s.pct / 100)), 14, 7);
      ctx.fill();

      ctx.fillStyle = t.text;
      ctx.font = '700 26px ' + NUM;
      ctx.textAlign = 'right';
      ctx.fillText(s.pct + '%', W - 124, y + 8);
      ctx.textAlign = 'left';
    });

    /* ---- 底部 ---- */
    ctx.fillStyle = t.sub;
    ctx.font = '400 24px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('进度看板 · 学习转盘 · 讲义阅读 · 作文批改', 84, H - 96);

    ctx.textAlign = 'right';
    ctx.fillStyle = t.accent;
    ctx.font = '600 24px ' + FONT;
    ctx.fillText('XIZONG STUDIO', W - 84, H - 96);

    return cvs;
  }

  /* ======================= 面板 ======================= */
  function open() {
    const themeBtns = Object.keys(THEMES).map((k) =>
      '<button class="theme-dot' + (k === state.theme ? ' is-active' : '') + '" data-theme="' + k + '" title="' + THEMES[k].name + '" aria-label="' + THEMES[k].name + '">' +
        '<span class="theme-dot__fill" style="background:linear-gradient(135deg,' + THEMES[k].from + ',' + THEMES[k].to + ')"></span>' +
        '<span class="theme-dot__name">' + THEMES[k].name + '</span>' +
      '</button>').join('');

    XZ.Sheet.open(
      '<h3 class="sheet__title">分享海报</h3>' +
      '<p class="sheet__text">生成一张学习进度海报，可保存后分享。</p>' +
      '<div class="poster-preview" id="posterPreview"><div class="poster-preview__loading">生成中…</div></div>' +
      '<div class="sheet__label mt-3">配色</div>' +
      '<div class="theme-row">' + themeBtns + '</div>' +
      '<div class="sheet__label mt-3">版式</div>' +
      '<div class="segmented" id="styleSeg">' +
        '<button class="segmented__btn' + (state.style === 'ring' ? ' is-active' : '') + '" data-style="ring">环形进度</button>' +
        '<button class="segmented__btn' + (state.style === 'big' ? ' is-active' : '') + '" data-style="big">大数字</button>' +
      '</div>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="poster-cancel">取消</button>' +
        '<button class="btn btn--block btn--primary" data-act="poster-save">' + icon('download', 'ico--sm') + '保存图片</button>' +
      '</div>',
      {
        onMount(panel) {
          const render = () => {
            const box = $('#posterPreview', panel);
            if (!box) return;
            try {
              const cvs = drawPoster(state.theme, state.style);
              box.innerHTML = '';
              const img = new Image();
              img.src = cvs.toDataURL('image/png');
              img.alt = '学习海报预览';
              img.className = 'poster-preview__img';
              box.appendChild(img);
            } catch (err) {
              box.innerHTML = '<div class="poster-preview__loading">生成失败：' + escapeHtml(String(err && err.message || err)) + '</div>';
            }
          };
          render();

          panel.addEventListener('click', (e) => {
            const tb = e.target.closest('[data-theme]');
            if (tb) {
              state.theme = tb.dataset.theme;
              $$('.theme-dot', panel).forEach((b) => b.classList.toggle('is-active', b === tb));
              render();
              return;
            }
            const sb = e.target.closest('[data-style]');
            if (sb) {
              state.style = sb.dataset.style;
              $$('.segmented__btn', panel).forEach((b) => b.classList.toggle('is-active', b === sb));
              render();
              return;
            }
            const act = e.target.closest('[data-act]');
            if (!act) return;
            if (act.dataset.act === 'poster-cancel') { XZ.Sheet.close(); return; }
            if (act.dataset.act === 'poster-save') {
              act.disabled = true;
              try {
                const cvs = drawPoster(state.theme, state.style);
                cvs.toBlob((blob) => {
                  act.disabled = false;
                  if (!blob) { Toast.show('生成失败', 'bad'); return; }
                  XZ.download('xizong-poster-' + XZ.dateKey() + '.png', blob);
                  Toast.show('海报已保存', 'ok');
                }, 'image/png');
              } catch (err) {
                act.disabled = false;
                Toast.show('生成失败：' + (err.message || err), 'bad');
              }
            }
          });
        }
      }
    );
  }

  global.Poster = { open, drawPoster, THEMES, state };
})(window);
