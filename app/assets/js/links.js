/* ==========================================================================
   常用入口（第三方外链）管理
   增删改 · 可恢复默认
   ========================================================================== */
(function (global) {
  'use strict';
  const XZ = global.XZ;
  const { $, $$, icon, escapeHtml, Settings, Toast } = XZ;

  const ICON_CHOICES = [
    { id: 'today', label: '日历' },
    { id: 'zap', label: '闪电' },
    { id: 'reader', label: '书本' },
    { id: 'writing', label: '写作' },
    { id: 'board', label: '看板' },
    { id: 'chart', label: '图表' },
    { id: 'link', label: '链接' },
    { id: 'flame', label: '火焰' },
    { id: 'target', label: '目标' },
    { id: 'sparkle', label: '星光' }
  ];

  const MAX_LINKS = 2;

  function open(app) {
    const links = (Settings.get('links', []) || []).slice(0, MAX_LINKS);
    const rows = links.length
      ? links.map((l, i) =>
          '<div class="link-row">' +
            '<span class="link-row__icon">' + icon(l.icon || 'link', 'ico--sm') + '</span>' +
            '<span class="link-row__main">' +
              '<span class="link-row__name">' + escapeHtml(l.name) + '</span>' +
              '<span class="link-row__url">' + escapeHtml(l.url) + '</span>' +
            '</span>' +
            '<button class="icon-btn icon-btn--plain" data-edit-link="' + i + '" aria-label="编辑">' + icon('writing', 'ico--sm') + '</button>' +
            '<button class="icon-btn icon-btn--plain" data-del-link="' + i + '" aria-label="删除">' + icon('trash', 'ico--sm') + '</button>' +
          '</div>').join('')
      : '<div class="empty" style="padding:26px 12px"><div class="empty__title">还没有常用入口</div><div class="empty__text">点下方新增</div></div>';

    XZ.Sheet.open(
      '<h3 class="sheet__title">常用入口</h3>' +
      '<p class="sheet__text">「今日」页只保留 ' + MAX_LINKS + ' 个入口，方便一键打开。</p>' +
      '<div class="stack stack--sm">' + rows + '</div>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="reset-links">恢复默认</button>' +
        '<button class="btn btn--block btn--primary" data-act="add-link"' + (links.length >= MAX_LINKS ? ' disabled' : '') + '>' + icon('plus', 'ico--sm') + '新增入口</button>' +
      '</div>',
      {
        onMount(panel) {
          panel.addEventListener('click', (e) => {
            const edit = e.target.closest('[data-edit-link]');
            if (edit) { editLinkSheet(app, Number(edit.dataset.editLink)); return; }

            const del = e.target.closest('[data-del-link]');
            if (del) {
              const idx = Number(del.dataset.delLink);
              const cur = Settings.get('links', []).slice();
              cur.splice(idx, 1);
              Settings.patch({ links: cur });
              XZ.Sheet.close();
              open(app);
              Toast.show('已删除');
              return;
            }

            const act = e.target.closest('[data-act]');
            if (!act) return;
            if (act.dataset.act === 'reset-links') {
              Settings.patch({ links: XZ.DEFAULT_SETTINGS.links.slice(0, MAX_LINKS) });
              XZ.Sheet.close();
              open(app);
              Toast.show('已恢复默认入口', 'ok');
              return;
            }
            if (act.dataset.act === 'add-link') {
              if ((Settings.get('links', []) || []).length >= MAX_LINKS) {
                Toast.show('最多保留 ' + MAX_LINKS + ' 个入口，先删掉一个', 'bad');
                return;
              }
              editLinkSheet(app, -1);
              return;
            }
          });
        }
      }
    );
  }

  function editLinkSheet(app, idx) {
    const links = Settings.get('links', []).slice();
    const isNew = idx < 0;
    const cur = isNew ? { name: '', desc: '', url: '', icon: 'link' } : links[idx];

    const iconBtns = ICON_CHOICES.map((c) =>
      '<button class="icon-choice' + ((cur.icon || 'link') === c.id ? ' is-active' : '') + '" data-icon="' + c.id + '" title="' + c.label + '">' +
        icon(c.id, 'ico--sm') +
      '</button>').join('');

    XZ.Sheet.open(
      '<h3 class="sheet__title">' + (isNew ? '新增入口' : '编辑入口') + '</h3>' +
      '<label class="field"><span class="field__label">名称</span>' +
        '<input class="input" id="lkName" value="' + escapeHtml(cur.name) + '" placeholder="如 ttsx 每日计划"></label>' +
      '<label class="field mt-2"><span class="field__label">说明（可选）</span>' +
        '<input class="input" id="lkDesc" value="' + escapeHtml(cur.desc || '') + '" placeholder="一句话描述"></label>' +
      '<label class="field mt-2"><span class="field__label">网址</span>' +
        '<input class="input" id="lkUrl" type="url" value="' + escapeHtml(cur.url) + '" placeholder="https://…"></label>' +
      '<div class="sheet__label mt-2">图标</div>' +
      '<div class="icon-choice-row">' + iconBtns + '</div>' +
      '<div class="row-flex mt-3" style="gap:10px">' +
        '<button class="btn btn--block" data-act="lk-cancel">取消</button>' +
        '<button class="btn btn--block btn--primary" data-act="lk-save">保存</button>' +
      '</div>',
      {
        onMount(panel) {
          let iconPick = cur.icon || 'link';
          panel.addEventListener('click', (e) => {
            const ib = e.target.closest('[data-icon]');
            if (ib) {
              iconPick = ib.dataset.icon;
              $$('.icon-choice', panel).forEach((b) => b.classList.toggle('is-active', b === ib));
              return;
            }
            const act = e.target.closest('[data-act]');
            if (!act) return;
            if (act.dataset.act === 'lk-cancel') { XZ.Sheet.close(); open(app); return; }
            if (act.dataset.act === 'lk-save') {
              const name = String($('#lkName', panel).value || '').trim();
              const desc = String($('#lkDesc', panel).value || '').trim();
              const url = String($('#lkUrl', panel).value || '').trim();
              if (!name) { Toast.show('请填写名称', 'bad'); return; }
              if (!/^https?:\/\//i.test(url)) { Toast.show('网址需要以 http:// 或 https:// 开头', 'bad'); return; }
              const next = Settings.get('links', []).slice();
              const item = { name: name, desc: desc, url: url, icon: iconPick };
              if (isNew) next.push(item); else next[idx] = item;
              Settings.patch({ links: next });
              XZ.Sheet.close();
              open(app);
              Toast.show('已保存', 'ok');
            }
          });
        }
      }
    );
  }

  global.LinksSheet = { open };
})(window);
