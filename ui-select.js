/* ==========================================================================
   自定义下拉选择（ui-select）
   --------------------------------------------------------------------------
   把页面里的原生 <select> 渐进增强为「触发器 + 弹出 listbox」。
   原生 select 保留在 DOM 中作为数据与值的唯一来源：业务代码继续读写
   $('provider').value、监听 change，组件只负责显示与交互。
   ========================================================================== */
(function () {
  'use strict';
  if (window.UISelect) return;

  var CHEVRON = '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">' +
    '<path class="ui-select-chev-stroke" d="M2.5 4.5L6 8l3.5-3.5"/>' +
    '<path class="ui-select-chev-fill" d="M1.5 3.6h9L6 9.6z"/>' +
    '</svg>';
  var CHECK = '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">' +
    '<path d="M2.2 6.4l2.6 2.5 5-5.6"/></svg>';

  var instances = [];
  var uid = 0;

  function firstEnabled(inst, fromEnd) {
    var opts = inst.select.options;
    var i;
    if (fromEnd) {
      for (i = opts.length - 1; i >= 0; i--) if (!opts[i].disabled) return i;
    } else {
      for (i = 0; i < opts.length; i++) if (!opts[i].disabled) return i;
    }
    return -1;
  }

  function optionNodes(inst) {
    return Array.prototype.slice.call(inst.menu.querySelectorAll('.ui-select-option[data-index]'));
  }

  function renderMenu(inst) {
    var select = inst.select;
    var menu = inst.menu;
    menu.innerHTML = '';
    var opts = select.options;
    if (!opts.length) {
      var empty = document.createElement('li');
      empty.className = 'ui-select-option ui-select-empty';
      empty.setAttribute('role', 'presentation');
      empty.textContent = '暂无可选项';
      menu.appendChild(empty);
      return;
    }
    for (var i = 0; i < opts.length; i++) {
      var o = opts[i];
      var li = document.createElement('li');
      li.className = 'ui-select-option';
      li.id = inst.id + '-opt-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('data-index', String(i));
      li.setAttribute('aria-selected', i === select.selectedIndex ? 'true' : 'false');
      if (o.disabled) li.setAttribute('aria-disabled', 'true');
      if (o.textContent) li.title = o.textContent;
      var check = document.createElement('span');
      check.className = 'ui-select-check';
      check.setAttribute('aria-hidden', 'true');
      check.innerHTML = CHECK;
      var txt = document.createElement('span');
      txt.className = 'ui-select-option-text';
      txt.textContent = o.textContent;
      li.appendChild(check);
      var ologo = o.getAttribute('data-logo');
      if (ologo) {
        var lspan = document.createElement('span');
        lspan.className = 'ui-select-logo' +
          (o.getAttribute('data-logo-mono') === 'true' ? ' is-mono' : '') +
          (o.getAttribute('data-logo-dark') === 'true' ? ' is-dark' : '');
        lspan.setAttribute('aria-hidden', 'true');
        var limg = document.createElement('img');
        limg.src = ologo;
        limg.alt = '';
        limg.draggable = false;
        lspan.appendChild(limg);
        li.appendChild(lspan);
      }
      li.appendChild(txt);
      menu.appendChild(li);
    }
  }

  function setActive(inst, index, scroll) {
    var nodes = optionNodes(inst);
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.remove('is-active');
    var opts = inst.select.options;
    var ok = index >= 0 && index < opts.length && !opts[index].disabled;
    if (!ok) {
      inst.active = -1;
      inst.trigger.removeAttribute('aria-activedescendant');
      return;
    }
    inst.active = index;
    var li = inst.menu.querySelector('.ui-select-option[data-index="' + index + '"]');
    if (li) {
      li.classList.add('is-active');
      inst.trigger.setAttribute('aria-activedescendant', li.id);
      if (scroll && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    }
  }

  function move(inst, delta) {
    var opts = inst.select.options;
    var n = opts.length;
    if (!n) return;
    var i = inst.active;
    for (var step = 0; step < n; step++) {
      i = (i + delta + n) % n;
      if (!opts[i].disabled) { setActive(inst, i, true); return; }
    }
  }

  function refresh(inst) {
    var select = inst.select;
    var idx = select.selectedIndex;
    var cur = idx >= 0 && select.options[idx] ? select.options[idx] : null;
    inst.valueEl.textContent = cur ? cur.textContent : '';
    // 触发器上的服务商 / 搜索引擎 Logo：跟随当前选项（没有 data-logo 的选项不显示）
    var logo = cur ? cur.getAttribute('data-logo') : '';
    inst.logoEl.hidden = !logo;
    inst.logoEl.className = 'ui-select-logo' +
      (logo && cur.getAttribute('data-logo-mono') === 'true' ? ' is-mono' : '') +
      (logo && cur.getAttribute('data-logo-dark') === 'true' ? ' is-dark' : '');
    if (logo) inst.logoImg.src = logo;
    else inst.logoImg.removeAttribute('src');
    var disabled = !!select.disabled;
    inst.wrap.classList.toggle('is-disabled', disabled);
    inst.trigger.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    inst.trigger.tabIndex = disabled ? -1 : 0;
    inst.wrap.hidden = !!select.hidden;

    var keepActive = inst.active;
    renderMenu(inst);
    if (inst.open) {
      var next = keepActive >= 0 && select.options[keepActive] && !select.options[keepActive].disabled
        ? keepActive
        : (idx >= 0 && select.options[idx] && !select.options[idx].disabled ? idx : firstEnabled(inst, false));
      setActive(inst, next, false);
      place(inst);
    }
  }

  function place(inst) {
    var wrap = inst.wrap;
    var menu = inst.menu;
    wrap.removeAttribute('data-placement');
    wrap.removeAttribute('data-align');
    var r = inst.trigger.getBoundingClientRect();
    var mh = menu.offsetHeight;
    var gap = 8;
    var below = window.innerHeight - r.bottom - gap;
    if (mh > below && (r.top - gap) > below) wrap.setAttribute('data-placement', 'top');

    var mr = menu.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    if (mr.right > vw - gap && wrap.getBoundingClientRect().left > (mr.width - r.width + gap)) {
      wrap.setAttribute('data-align', 'right');
    }
  }

  function onDocDown(e) {
    for (var i = 0; i < instances.length; i++) {
      var inst = instances[i];
      if (inst.open && !inst.wrap.contains(e.target)) close(inst, false);
    }
  }

  function open(inst) {
    if (inst.open || inst.select.disabled) return;
    for (var i = 0; i < instances.length; i++) {
      if (instances[i] !== inst && instances[i].open) close(instances[i], false);
    }
    inst.open = true;
    inst.wrap.classList.add('is-open');
    inst.trigger.setAttribute('aria-expanded', 'true');
    inst.menu.hidden = false;
    refresh(inst);
    document.addEventListener('pointerdown', onDocDown, true);
    var start = inst.select.selectedIndex;
    if (start < 0 || (inst.select.options[start] && inst.select.options[start].disabled)) {
      start = firstEnabled(inst, false);
    }
    setActive(inst, start, true);
    place(inst);
  }

  function close(inst, focus) {
    if (!inst.open) return;
    inst.open = false;
    inst.wrap.classList.remove('is-open');
    inst.trigger.setAttribute('aria-expanded', 'false');
    inst.trigger.removeAttribute('aria-activedescendant');
    inst.menu.hidden = true;
    var nodes = optionNodes(inst);
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.remove('is-active');
    inst.active = -1;
    document.removeEventListener('pointerdown', onDocDown, true);
    if (focus) inst.trigger.focus();
  }

  function choose(inst, index) {
    var select = inst.select;
    var o = select.options[index];
    if (!o || o.disabled) return;
    var changed = select.value !== o.value;
    close(inst, true);
    if (changed) {
      select.value = o.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    refresh(inst);
  }

  function createInstance(select) {
    var id = select.id || ('ui-select-' + (++uid));
    var wrap = document.createElement('div');
    wrap.className = 'ui-select';
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add('ui-select-native');
    select.setAttribute('tabindex', '-1');
    select.setAttribute('aria-hidden', 'true');

    var trigger = document.createElement('div');
    trigger.className = 'ui-select-trigger';
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', id + '-menu');
    trigger.tabIndex = 0;
    var logoEl = document.createElement('span');
    logoEl.className = 'ui-select-logo';
    logoEl.setAttribute('aria-hidden', 'true');
    logoEl.hidden = true;
    var logoImg = document.createElement('img');
    logoImg.alt = '';
    logoImg.draggable = false;
    logoEl.appendChild(logoImg);
    var valueEl = document.createElement('span');
    valueEl.className = 'ui-select-value';
    valueEl.id = id + '-value';
    var chevron = document.createElement('span');
    chevron.className = 'ui-select-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    chevron.innerHTML = CHEVRON;
    trigger.appendChild(logoEl);
    trigger.appendChild(valueEl);
    trigger.appendChild(chevron);

    var label = select.id ? document.querySelector('label[for="' + select.id + '"]') : null;
    if (label) {
      if (!label.id) label.id = id + '-label';
      trigger.setAttribute('aria-labelledby', label.id + ' ' + valueEl.id);
    }

    var menu = document.createElement('ul');
    menu.className = 'ui-select-menu';
    menu.id = id + '-menu';
    menu.setAttribute('role', 'listbox');
    menu.tabIndex = -1;
    menu.hidden = true;
    if (label) menu.setAttribute('aria-labelledby', label.id);

    wrap.appendChild(trigger);
    wrap.appendChild(menu);

    var inst = {
      id: id, select: select, wrap: wrap, trigger: trigger, menu: menu,
      valueEl: valueEl, logoEl: logoEl, logoImg: logoImg, label: label, open: false, active: -1
    };

    trigger.addEventListener('click', function (e) {
      e.preventDefault();
      trigger.focus();
      if (inst.open) close(inst, true); else open(inst);
    });
    trigger.addEventListener('keydown', function (e) {
      var k = e.key;
      if (!inst.open) {
        if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') {
          e.preventDefault();
          open(inst);
        }
        return;
      }
      if (k === 'ArrowDown') { e.preventDefault(); move(inst, 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); move(inst, -1); }
      else if (k === 'Home') { e.preventDefault(); setActive(inst, firstEnabled(inst, false), true); }
      else if (k === 'End') { e.preventDefault(); setActive(inst, firstEnabled(inst, true), true); }
      else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        if (inst.active >= 0) choose(inst, inst.active);
      } else if (k === 'Escape') { e.preventDefault(); close(inst, true); }
      else if (k === 'Tab') { close(inst, false); }
    });
    menu.addEventListener('mousedown', function (e) { e.preventDefault(); });
    menu.addEventListener('click', function (e) {
      var li = e.target && e.target.closest ? e.target.closest('.ui-select-option[data-index]') : null;
      if (!li) return;
      choose(inst, parseInt(li.getAttribute('data-index'), 10));
    });
    menu.addEventListener('mousemove', function (e) {
      var li = e.target && e.target.closest ? e.target.closest('.ui-select-option[data-index]') : null;
      if (!li) return;
      var idx = parseInt(li.getAttribute('data-index'), 10);
      if (idx !== inst.active && !(inst.select.options[idx] && inst.select.options[idx].disabled)) {
        setActive(inst, idx, false);
      }
    });
    menu.addEventListener('mouseleave', function () {
      if (inst.open) setActive(inst, inst.select.selectedIndex, false);
    });
    if (label) {
      label.addEventListener('click', function (e) {
        if (select.disabled) return;
        e.preventDefault();
        trigger.focus();
        if (!inst.open) open(inst);
      });
    }

    // 原生 select 的选项重建 / hidden / disabled 变化时保持同步
    var mo = new MutationObserver(function () { refresh(inst); });
    mo.observe(select, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['hidden', 'disabled']
    });
    inst.mo = mo;

    instances.push(inst);
    refresh(inst);
    return inst;
  }

  function enhance(select) {
    if (!select || select.dataset.uiSelect === 'done') return null;
    select.dataset.uiSelect = 'done';
    return createInstance(select);
  }

  function sync(target) {
    if (typeof target === 'string') target = document.getElementById(target);
    if (!target) return;
    for (var i = 0; i < instances.length; i++) {
      if (instances[i].select === target || instances[i].wrap === target) { refresh(instances[i]); return; }
    }
  }

  function syncAll() {
    for (var i = 0; i < instances.length; i++) refresh(instances[i]);
  }

  function init() {
    var list = document.querySelectorAll('select');
    for (var i = 0; i < list.length; i++) enhance(list[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.UISelect = {
    enhance: enhance,
    sync: sync,
    syncAll: syncAll,
    count: function () { return instances.length; }
  };
})();
