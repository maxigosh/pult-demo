// Давенталь — общие скрипты: мобильное меню, табы, формы заявки
document.addEventListener('DOMContentLoaded', () => {
  // подсказка «листайте» под каруселями услуг и статей (видна только на телефоне)
  document.querySelectorAll('.grid.cols-3:not(.list)').forEach(g => {
    if (g.children.length > 1 && g.querySelector(':scope > .svc, :scope > .post')) {
      const h = document.createElement('p'); h.className = 'swipe-hint'; h.textContent = 'Листайте вбок →'; g.after(h);
    }
  });

  const mm = document.querySelector('.mobile-menu');
  document.querySelector('.burger')?.addEventListener('click', () => mm.classList.add('open'));
  mm?.querySelector('.close')?.addEventListener('click', () => mm.classList.remove('open'));

  // tabs: [data-tabs] > [data-tab=x] buttons, [data-pane=x] panes
  document.querySelectorAll('[data-tabs]').forEach(group => {
    const btns = group.querySelectorAll('[data-tab]');
    const scope = group.closest('[data-tabs-scope]') || document;
    btns.forEach(b => b.addEventListener('click', () => {
      btns.forEach(x => x.classList.toggle('on', x === b));
      scope.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== b.dataset.tab);
    }));
  });

  // forms: send to send.php (email / Telegram). Without backend (preview) — show confirmation only.
  document.querySelectorAll('form[data-demo]').forEach(f => {
    const t0 = Date.now();
    const hp = document.createElement('input');
    hp.type = 'text'; hp.name = 'website'; hp.tabIndex = -1; hp.autocomplete = 'off';
    hp.setAttribute('aria-hidden', 'true'); hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
    f.appendChild(hp);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!f.checkValidity()) { f.reportValidity(); return; }
      const btn = f.querySelector('button[type=submit]');
      const label = el => {
        if (el.id) { const l = f.querySelector(`label[for="${el.id}"]`); if (l) return l.textContent.trim(); }
        const wrap = el.closest('label'); if (wrap) return wrap.textContent.trim().slice(0, 120);
        return el.name || el.placeholder || 'Поле';
      };
      const fields = [];
      f.querySelectorAll('input, select, textarea').forEach(el => {
        if (el === hp || !el.name && !el.id) return;
        if (el.type === 'checkbox') { if (el.checked && el.name !== 'agree' && !el.required) fields.push({ label: label(el), value: 'да' }); return; }
        if (el.type === 'radio') { if (el.checked) fields.push({ label: 'Роль', value: label(el) }); return; }
        if (el.type === 'password') return;
        if (el.value) fields.push({ label: label(el), value: el.value });
      });
      const heading = f.querySelector('h2, h3')?.textContent || document.querySelector('h1')?.textContent || 'Заявка';
      const body = new FormData();
      body.append('_fields', JSON.stringify(fields)); body.append('_form', heading.trim());
      body.append('_page', location.pathname); body.append('_t', String(t0)); body.append('website', hp.value);
      if (btn) { btn.disabled = true; btn.dataset.txt = btn.textContent; btn.textContent = 'Отправляем…'; }
      try {
        const r = await fetch('send.php', { method: 'POST', body });
        if (r.ok || r.status === 404 || r.status === 405) { f.classList.add('sent'); return; } // 404/405 — превью без сервера
        throw new Error(r.status);
      } catch (err) {
        if (location.protocol === 'file:') { f.classList.add('sent'); return; }
        let msg = f.querySelector('.form-err');
        if (!msg) { msg = document.createElement('p'); msg.className = 'form-err'; msg.setAttribute('role', 'alert'); (btn || f).after(msg); }
        msg.textContent = 'Не удалось отправить заявку. Проверьте интернет и попробуйте ещё раз.';
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = btn.dataset.txt; }
      }
    });
  });

});
