(() => {
  const modes = ['simple', 'pro'];
  const tabs = modes.map(mode => document.getElementById('tab-' + mode));
  const panels = modes.map(mode => document.getElementById('pane-' + mode));
  const shared = ['farceInput', 'batonWeightInput', 'allowanceInput'];
  let active = 0;

  function select(index) {
    if (index === active) return;
    for (const id of shared) {
      const source = document.getElementById(modes[active] + '-' + id);
      const target = document.getElementById(modes[index] + '-' + id);
      target.value = source.value;
      target.dispatchEvent(new Event('input', { bubbles: true }));
    }
    active = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === active));
      tab.tabIndex = i === active ? 0 : -1;
      panels[i].hidden = i !== active;
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const target = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : 1 - i;
      select(target);
      tabs[target].focus();
    });
  });
})();

// ПРО uses the original controls and result nodes in a batch-first layout.
// Moving nodes leaves all calculation event bindings and values intact.
(() => {
  const pane = document.getElementById('pane-pro');
  const fields = pane.querySelector('.casing-fields');
  const get = id => document.getElementById('pro-' + id);
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const step = (index, title) => {
    const heading = el('h2', 'workbench-step');
    const count = el('span', 'workbench-step-num', index);
    count.setAttribute('aria-hidden','true');
    heading.append(count, document.createTextNode(title));
    return heading;
  };
  const dropdown = (label, ...children) => {
    const details = el('details','workbench-disclosure');
    details.append(el('summary', '', label), ...children);
    return details;
  };

  pane.querySelector('.workbench-hint').textContent = 'Задайте партию и выберите оболочку. Расчёт обновится сразу.';
  const inputPanel = fields.closest('.casing-panel');
  inputPanel.classList.add('workbench-pro-form');
  inputPanel.querySelector('h2').replaceWith(step('01', 'Партия'));
  inputPanel.querySelector('h2').id = 'pro-inputTitle';

  const weight = get('farceInput').closest('.casing-field');
  const category = get('categoryFilterSelect').closest('.casing-select');
  const casing = get('casingSelect').closest('.casing-select');
  const casingLabel = casing.querySelector('label');
  casingLabel.textContent = 'Материал и калибр';
  const density = get('densitySlider').closest('.casing-density');
  const reserve = get('wastePctInput').closest('.casing-field');
  const allowance = get('allowanceRow');
  const batch = el('div','workbench-two');
  batch.append(weight, get('batonWeightRow'));
  const reserves = el('div','workbench-two');
  reserves.append(allowance,reserve);
  const settings = dropdown('Плотность, припуск и запас', density, reserves);
  settings.classList.add('workbench-settings');
  fields.replaceChildren(batch, step('02','Оболочка'), casing, dropdown('Фильтр по материалу',category), settings);

  const resultTitle = get('resultTitle');
  const resultPanel = resultTitle.closest('.casing-panel');
  resultPanel.classList.add('workbench-pro-result');
  const heading = step('03','Сколько отмерить');
  heading.id = 'pro-resultTitle';
  resultTitle.replaceWith(heading);
  const meter = get('meterResultsBlock');
  const piece = get('pieceResultsBlock');
  const row = id => get(id).closest('.casing-result');

  function makeWeightRuler() {
    const input = get('batonWeightInput');
    const step = 10;
    const tickWidth = 10;
    const form = el('div', 'workbench-ruler');
    const caption = el('div', 'workbench-ruler-caption');
    const label = el('span', '', 'Вес одного батона');
    label.id = 'pro-batonRulerLabel';
    const reading = el('output', '');
    const track = el('div', 'workbench-ruler-track');
    const window = el('div', 'workbench-ruler-window');
    const viewport = el('div', 'workbench-ruler-scroll');
    const tape = el('div', 'workbench-ruler-tape');
    const index = el('span', 'workbench-ruler-index');
    viewport.id = 'pro-batonRuler';
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'slider');
    viewport.setAttribute('aria-labelledby', label.id);
    viewport.setAttribute('aria-orientation', 'horizontal');
    [tape, index].forEach(node => node.setAttribute('aria-hidden', 'true'));
    viewport.append(tape);
    window.append(viewport, index);

    let min = 10, max = 0;
    let positionFromField = null;
    let scrolling = false;
    let mouse = null;
    function fillTape(n) {
      // Keep the number of ticks bounded even for large manually entered weights.
      min = n > 2000 ? Math.floor(n / 1000) * 1000 - 500 : 10;
      max = n > 2000 ? min + 2000 : 2000;
      const ticks = document.createDocumentFragment();
      for (let i = min; i <= max; i += step) {
        const tick = el('span', 'workbench-ruler-tick');
        if (i % 100 === 0) tick.append(el('span', '', i.toLocaleString('ru-RU')));
        else if (i % 50 === 0) tick.classList.add('medium');
        ticks.append(tick);
      }
      tape.replaceChildren(ticks);
      viewport.setAttribute('aria-valuemin', min);
      viewport.setAttribute('aria-valuemax', max);
    }
    function render() {
      const n = input.valueAsNumber;
      const valid = Number.isFinite(n) && n > 0;
      const current = valid ? n : 10;
      if (current < min || current > max) fillTape(current);
      reading.value = valid ? n.toLocaleString('ru-RU') + ' г' : 'Не задан';
      viewport.setAttribute('aria-valuenow', String(Math.min(max, Math.max(min, current))));
      viewport.setAttribute('aria-valuetext', reading.value);
      if (!scrolling && viewport.clientWidth > 0) {
        positionFromField = Math.max(0, Math.round((current - min) / step)) * tickWidth;
        viewport.scrollLeft = positionFromField;
      }
    }
    function apply(n) {
      if (n === input.valueAsNumber) return;
      input.value = String(n);
      input.dispatchEvent(new Event('input', {bubbles: true}));
    }
    function shift(delta) {
      apply(Math.max(10, (input.valueAsNumber || 0) + delta));
    }
    const adjust = (text, delta) => {
      const button = el('button', '', text);
      button.type = 'button';
      button.setAttribute('aria-label', delta < 0 ? 'Уменьшить вес на 10 г' : 'Увеличить вес на 10 г');
      button.addEventListener('click', () => shift(delta));
      return button;
    };
    viewport.addEventListener('scroll', () => {
      if (!viewport.clientWidth) return;
      const offset = viewport.scrollLeft;
      if (positionFromField !== null && Math.abs(offset - positionFromField) < 1) return;
      positionFromField = null;
      scrolling = true;
      apply(Math.max(min, Math.min(max, min + Math.round(offset / tickWidth) * step)));
      scrolling = false;
    }, {passive: true});
    viewport.addEventListener('keydown', event => {
      const deltas = {ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10, PageDown: -100, PageUp: 100};
      if (event.key in deltas) { event.preventDefault(); shift(deltas[event.key]); }
      else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); apply(event.key === 'Home' ? min : max); }
    });
    // Touch and trackpad use native horizontal scroll; add mouse dragging too.
    viewport.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      viewport.focus({preventScroll: true});
      viewport.setPointerCapture(event.pointerId);
      mouse = {x: event.clientX, left: viewport.scrollLeft};
      viewport.classList.add('is-dragging');
    });
    viewport.addEventListener('pointermove', event => {
      if (mouse) viewport.scrollLeft = mouse.left + mouse.x - event.clientX;
    });
    function stopMouse() {
      if (!mouse) return;
      mouse = null;
      viewport.classList.remove('is-dragging');
      viewport.scrollLeft = Math.round(viewport.scrollLeft / tickWidth) * tickWidth;
    }
    viewport.addEventListener('lostpointercapture', stopMouse);
    viewport.addEventListener('pointerup', stopMouse);
    viewport.addEventListener('pointercancel', stopMouse);
    input.addEventListener('input', render);
    input.addEventListener('change', render);
    get('resetBtn').addEventListener('click', render);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(render).observe(viewport);
    caption.append(label, reading);
    track.append(adjust('−', -10), window, adjust('+', 10));
    form.append(caption, track);
    render();
    return form;
  }

  function layOut(parent, lead, cards, label) {
    const support = Array.from(parent.children).filter(child => child !== lead && !cards.includes(child));
    lead.classList.add('workbench-measure');
    const cardGrid = el('div','workbench-result-pair');
    cards.forEach(card => {
      const box = el('dl','workbench-stat');
      box.append(...Array.from(card.children));
      cardGrid.append(box);
    });
    const detailsList = el('dl','workbench-breakdown');
    detailsList.append(...support);
    const leadList = el('dl','workbench-lead');
    leadList.append(lead);
    // The engine holds a reference to the original container and toggles its
    // hidden class, so keep that container alive. The result grouping is visual.
    const container = el('div','workbench-result-mode');
    if (parent === meter) {
      const measureCard = el('div', 'workbench-measure-card');
      measureCard.append(leadList, makeWeightRuler());
      container.append(measureCard);
    } else {
      container.append(leadList);
    }
    container.append(cardGrid, dropdown(label,detailsList));
    parent.replaceChildren(container);
  }
  layOut(meter, row('resMeterCutLen'), [row('resMeterBatons'),row('resMeterTotalM')], 'Чистая длина и фаршеёмкость');
  layOut(piece, row('resPieceCount'), [row('resPieceAvgLoad'),row('resPieceCapacityKg')], 'Диапазон и длина отрезков');
  const actions = pane.querySelector('.workbench-actions');
  resultPanel.append(actions);
  // On phones show the result before optional settings, without duplicating inputs.
  const phone = window.matchMedia('(max-width: 700px)');
  function placeSettings() {
    if (phone.matches) resultPanel.insertBefore(settings, actions);
    else fields.append(settings);
  }
  placeSettings();
  phone.addEventListener('change', placeSettings);
})();
