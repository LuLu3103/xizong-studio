/* ==========================================================================
   主题引擎
   主题色（8 套）× 圆角形状（4 套）× 背景纹理（3 套）+ 预设组合
   全部落到 CSS 变量，切换即时生效、无需刷新
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Settings, Toast } = XZ;

  /* ---------------- 主题色板 ----------------
     每套由色相 h + 饱和度系数 sat 生成 10 级蓝阶，
     保证与原始 ocean 蓝（h=220）视觉一致。            */
  const PALETTES = [
    { id: 'ocean',   name: '海盐蓝', h: 220, sat: 1.00, note: '默认 · 清爽' },
    { id: 'indigo',  name: '靛青',   h: 243, sat: 0.96, note: '沉静专注' },
    { id: 'violet',  name: '紫罗兰', h: 268, sat: 0.92, note: '温柔一点' },
    { id: 'cyan',    name: '冰川',   h: 196, sat: 1.00, note: '明亮通透' },
    { id: 'teal',    name: '青碧',   h: 174, sat: 0.92, note: '安静护眼' },
    { id: 'rose',    name: '霞粉',   h: 344, sat: 0.94, note: '轻快一点' },
    { id: 'amber',   name: '琥珀',   h: 32,  sat: 1.00, note: '暖调提醒' },
    { id: 'slate',   name: '石墨',   h: 218, sat: 0.32, note: '极简低饱和' }
  ];

  /* ---------------- 形状 ---------------- */
  const SHAPES = [
    { id: 'sharp', name: '利落', r: [3, 5, 7, 10, 14], note: '克制硬朗' },
    { id: 'round', name: '圆润', r: [8, 12, 16, 22, 28], note: 'iOS 默认' },
    { id: 'soft',  name: '饱满', r: [12, 18, 24, 32, 40], note: '更柔和' },
    { id: 'squircle', name: '方糖', r: [16, 24, 32, 42, 52], note: '大圆角' }
  ];

  /* ---------------- 背景纹理 ---------------- */
  const TEXTURES = [
    { id: 'plain', name: '纯净' },
    { id: 'gradient', name: '渐变' },
    { id: 'grid', name: '网格' }
  ];

  /* ---------------- 预设组合 ---------------- */
  const PRESETS = [
    { id: 'ocean',    name: '海盐蓝', accent: 'ocean',  shape: 'round',    texture: 'plain' },
    { id: 'indigo',   name: '靛夜',   accent: 'indigo', shape: 'soft',     texture: 'gradient' },
    { id: 'frost',    name: '冰川',   accent: 'cyan',   shape: 'squircle', texture: 'grid' },
    { id: 'matcha',   name: '青碧',   accent: 'teal',   shape: 'soft',     texture: 'plain' },
    { id: 'sakura',   name: '霞粉',   accent: 'rose',   shape: 'squircle', texture: 'gradient' },
    { id: 'graphite', name: '石墨',   accent: 'slate',  shape: 'sharp',    texture: 'grid' }
  ];

  const DEFAULT_THEME = { accent: 'ocean', shape: 'round', texture: 'plain' };

  /* ---------------- 色阶生成 ---------------- */
  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s));
    l = Math.max(0, Math.min(100, l));
    return { h: h, s: s, l: l };
  }

  /* HSL -> 十六进制 */
  function hex(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const to = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
    return '#' + to(f(0)) + to(f(8)) + to(f(4));
  }

  /* HSL -> "r, g, b" 供 rgba() 用 */
  function rgb(h, s, l) {
    const hx = hex(h, s, l).slice(1);
    return [0, 2, 4].map((i) => parseInt(hx.slice(i, i + 2), 16)).join(', ');
  }

  /* 由调色板生成 10 级色阶 */
  function scaleOf(p) {
    const k = p.sat;
    return [
      { l: 98.6, s: 100 }, { l: 97.0, s: 100 }, { l: 94.0, s: 100 },
      { l: 89.0, s: 96 },  { l: 82.0, s: 92 },  { l: 71.0, s: 90 },
      { l: 60.0, s: 91 },  { l: 53.0, s: 83 },  { l: 46.0, s: 78 },
      { l: 33.0, s: 64 }
    ].map((st) => hsl(p.h, st.s * k, st.l));
  }

  function paletteOf(id) {
    return PALETTES.find((p) => p.id === id) || PALETTES[0];
  }
  function shapeOf(id) {
    return SHAPES.find((s) => s.id === id) || SHAPES[0];
  }

  /* ---------------- 应用 ---------------- */
  function apply(t, opts) {
    const th = normalize(t);
    const root = document.documentElement;
    const p = paletteOf(th.accent);
    const sc = scaleOf(p);
    const names = ['25', '50', '100', '200', '300', '400', '500', '600', '700', '800'];

    names.forEach((n, i) => {
      const c = sc[i];
      root.style.setProperty('--b-' + n, hex(c.h, c.s, c.l));
    });

    /* RGB 分量 */
    root.style.setProperty('--b-300-rgb', rgb(sc[3].h, sc[3].s, sc[3].l));
    root.style.setProperty('--b-400-rgb', rgb(sc[4].h, sc[4].s, sc[4].l));
    root.style.setProperty('--b-500-rgb', rgb(sc[5].h, sc[5].s, sc[5].l));
    root.style.setProperty('--b-600-rgb', rgb(sc[6].h, sc[6].s, sc[6].l));
    root.style.setProperty('--b-700-rgb', rgb(sc[7].h, sc[7].s, sc[7].l));
    root.style.setProperty('--b-800-rgb', rgb(sc[8].h, sc[8].s, sc[8].l));
    root.style.setProperty('--accent-rgb', rgb(sc[6].h, sc[6].s, sc[6].l));

    /* 画布 / 次级表面：极浅的同色相底色 */
    root.style.setProperty('--canvas', hex(p.h, 34 * p.sat, 97.4));
    root.style.setProperty('--surface-2', hex(p.h, 60 * p.sat, 99.1));

    /* 圆角 */
    const sh = shapeOf(th.shape);
    const rn = ['xs', 'sm', 'md', 'lg', 'xl'];
    sh.r.forEach((v, i) => root.style.setProperty('--r-' + rn[i], v + 'px'));

    /* 纹理 */
    root.setAttribute('data-tex-id', th.texture || 'plain');
    root.setAttribute('data-accent-id', th.accent);

    /* 浏览器 UI 颜色 */
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', th.texture === 'plain' ? hex(p.h, 34 * p.sat, 97.4) : hex(p.h, 40 * p.sat, 96));

    if (!opts || !opts.silent) {
      Store_save(th);
    }
    return th;
  }

  function Store_save(th) {
    try { Settings.patch({ theme: th }); } catch (e) {}
  }

  /* 兼容旧版字符串主题（'ocean'） */
  function normalize(t) {
    if (!t) return Object.assign({}, DEFAULT_THEME);
    if (typeof t === 'string') {
      const hit = PRESETS.find((p) => p.id === t) || PRESETS.find((p) => p.accent === t);
      if (hit) return { accent: hit.accent, shape: hit.shape, texture: hit.texture };
      return Object.assign({}, DEFAULT_THEME);
    }
    return {
      accent: t.accent || DEFAULT_THEME.accent,
      shape: t.shape || DEFAULT_THEME.shape,
      texture: t.texture || DEFAULT_THEME.texture
    };
  }

  function current() {
    return normalize(Settings.get('theme', DEFAULT_THEME));
  }

  /* 当前强调色的十六进制（给 canvas / SVG 用） */
  function accent(step) {
    const p = paletteOf(current().accent);
    const sc = scaleOf(p);
    const i = { 400: 4, 500: 5, 600: 6, 700: 7, 800: 8 }[step || 600];
    const c = sc[i === undefined ? 6 : i];
    return hex(c.h, c.s, c.l);
  }

  /* ---------------- 外观选择面板 ---------------- */
  function sheet(app) {
    const cur = current();

    const swatches = PALETTES.map((p) => {
      const sc = scaleOf(p);
      const bg = 'linear-gradient(135deg,' + hex(sc[3].h, sc[3].s, sc[3].l) + ',' +
        hex(sc[7].h, sc[7].s, sc[7].l) + ')';
      return '<button class="swatch' + (p.id === cur.accent ? ' is-active' : '') + '" data-accent="' + p.id + '" ' +
        'title="' + escapeHtml(p.name) + '">' +
        '<span class="swatch__chip" style="background:' + bg + '">' +
          (p.id === cur.accent ? icon('check', 'ico--sm') : '') +
        '</span>' +
        '<span class="swatch__name">' + escapeHtml(p.name) + '</span>' +
      '</button>';
    }).join('');

    const shapeBtns = SHAPES.map((s) => {
      const rr = Math.max(3, Math.min(14, Math.round(s.r[2] * 0.5)));
      return '<button class="shape-opt' + (s.id === cur.shape ? ' is-active' : '') + '" data-shape="' + s.id + '">' +
        '<span class="shape-opt__demo" style="border-radius:' + rr + 'px"></span>' +
        '<span class="shape-opt__name">' + escapeHtml(s.name) + '</span>' +
        '<span class="shape-opt__note">' + escapeHtml(s.note) + '</span>' +
      '</button>';
    }).join('');

    const texBtns = TEXTURES.map((t) =>
      '<button class="tex-opt' + (t.id === cur.texture ? ' is-active' : '') + '" data-texture="' + t.id + '">' +
        '<span class="tex-opt__demo tex-opt__demo--' + t.id + '"></span>' +
        '<span class="tex-opt__name">' + escapeHtml(t.name) + '</span>' +
      '</button>').join('');

    const presetBtns = PRESETS.map((p) => {
      const pl = paletteOf(p.accent);
      const sc = scaleOf(pl);
      const bg = 'linear-gradient(135deg,' + hex(sc[4].h, sc[4].s, sc[4].l) + ',' + hex(sc[8].h, sc[8].s, sc[8].l) + ')';
      const on = p.accent === cur.accent && p.shape === cur.shape && p.texture === cur.texture;
      return '<button class="preset' + (on ? ' is-active' : '') + '" data-preset="' + p.id + '">' +
        '<span class="preset__dot" style="background:' + bg + '"></span>' +
        '<span class="preset__name">' + escapeHtml(p.name) + '</span>' +
      '</button>';
    }).join('');

    XZ.Sheet.open(
      '<h3 class="sheet__title">外观主题</h3>' +
      '<p class="sheet__text">选一个顺眼的组合，切换立即生效。</p>' +

      '<div class="theme-block">' +
        '<div class="theme-block__label">' + icon('sparkle', 'ico--sm') + '快速预设</div>' +
        '<div class="preset-row">' + presetBtns + '</div>' +
      '</div>' +

      '<div class="theme-block">' +
        '<div class="theme-block__label">' + icon('palette', 'ico--sm') + '主题色</div>' +
        '<div class="swatch-row">' + swatches + '</div>' +
      '</div>' +

      '<div class="theme-block">' +
        '<div class="theme-block__label">' + icon('shape', 'ico--sm') + '圆角形状</div>' +
        '<div class="shape-row">' + shapeBtns + '</div>' +
      '</div>' +

      '<div class="theme-block">' +
        '<div class="theme-block__label">' + icon('grid', 'ico--sm') + '背景纹理</div>' +
        '<div class="tex-row">' + texBtns + '</div>' +
      '</div>' +

      '<div class="row-flex mt-3">' +
        '<button class="btn btn--block" data-act="th-reset">恢复默认</button>' +
      '</div>',
      {
        onMount(panel) {
          const repaint = () => {
            const t = current();
            $$('.swatch', panel).forEach((b) => {
              const on = b.dataset.accent === t.accent;
              b.classList.toggle('is-active', on);
              const chip = b.querySelector('.swatch__chip');
              if (chip) chip.innerHTML = on ? icon('check', 'ico--sm') : '';
            });
            $$('.shape-opt', panel).forEach((b) => b.classList.toggle('is-active', b.dataset.shape === t.shape));
            $$('.tex-opt', panel).forEach((b) => b.classList.toggle('is-active', b.dataset.texture === t.texture));
            $$('.preset', panel).forEach((b) => {
              const p = PRESETS.find((x) => x.id === b.dataset.preset);
              b.classList.toggle('is-active', !!p && p.accent === t.accent && p.shape === t.shape && p.texture === t.texture);
            });
          };

          panel.addEventListener('click', (e) => {
            const ac = e.target.closest('[data-accent]');
            if (ac) {
              const t = current();
              t.accent = ac.dataset.accent;
              apply(t);
              repaint();
              if (app) app.refresh();
              return;
            }
            const sp = e.target.closest('[data-shape]');
            if (sp) {
              const t = current();
              t.shape = sp.dataset.shape;
              apply(t);
              repaint();
              if (app) app.refresh();
              return;
            }
            const tx = e.target.closest('[data-texture]');
            if (tx) {
              const t = current();
              t.texture = tx.dataset.texture;
              apply(t);
              repaint();
              if (app) app.refresh();
              return;
            }
            const pr = e.target.closest('[data-preset]');
            if (pr) {
              const p = PRESETS.find((x) => x.id === pr.dataset.preset);
              if (p) {
                apply({ accent: p.accent, shape: p.shape, texture: p.texture });
                repaint();
                if (app) app.refresh();
                Toast.show('已切换到「' + p.name + '」', 'ok');
              }
              return;
            }
            if (e.target.closest('[data-act="th-reset"]')) {
              apply(Object.assign({}, DEFAULT_THEME));
              repaint();
              if (app) app.refresh();
              Toast.show('已恢复默认外观');
            }
          });
        }
      }
    );
  }

  global.XZ.Theme = {
    PALETTES, SHAPES, TEXTURES, PRESETS, DEFAULT_THEME,
    apply, current, normalize, accent, sheet,
    paletteOf, shapeOf, scaleOf, hex
  };
})(window);
