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
    const form = el('div', 'workbench-ruler');
    const caption = el('div', 'workbench-ruler-caption');
    const label = el('label', '', 'Вес одного батона');
    const reading = el('output', '');
    const track = el('div', 'workbench-ruler-track');
    const scale = el('input', '');
    scale.id = 'pro-batonRuler';
    scale.type = 'range';
    scale.min = 10;
    scale.step = 10;
    label.htmlFor = scale.id;
    reading.htmlFor = scale.id;
    const adjust = (text, delta) => {
      const button = el('button', '', text);
      button.type = 'button';
      button.setAttribute('aria-label', delta < 0 ? 'Уменьшить вес на 10 г' : 'Увеличить вес на 10 г');
      button.addEventListener('click', () => apply(Math.max(10, (input.valueAsNumber || 0) + delta)));
      return button;
    };
    function render() {
      const n = input.valueAsNumber;
      scale.max = Math.max(1000, Math.ceil((Number.isFinite(n) ? n : 0) / 250) * 250);
      scale.value = Number.isFinite(n) && n > 0 ? n : scale.min;
      reading.value = Number.isFinite(n) && n > 0 ? n.toLocaleString('ru-RU') + ' г' : 'Не задан';
      scale.setAttribute('aria-valuetext', scale.value + ' г');
    }
    function apply(n) {
      input.value = String(n);
      input.dispatchEvent(new Event('input', {bubbles:true}));
    }
    scale.addEventListener('input', () => apply(scale.valueAsNumber));
    input.addEventListener('input', render);
    input.addEventListener('change', render);
    // The original reset updates field values without a synthetic input event.
    get('resetBtn').addEventListener('click', render);
    caption.append(label, reading);
    track.append(adjust('−', -10), scale, adjust('+', 10));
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
    container.append(leadList);
    if (parent === meter) container.append(makeWeightRuler());
    container.append(cardGrid, dropdown(label,detailsList));
    parent.replaceChildren(container);
  }
  layOut(meter, row('resMeterCutLen'), [row('resMeterBatons'),row('resMeterTotalM')], 'Чистая длина и фаршеёмкость');
  layOut(piece, row('resPieceCount'), [row('resPieceAvgLoad'),row('resPieceCapacityKg')], 'Диапазон и длина отрезков');
  const actions = pane.querySelector('.workbench-actions');
  resultPanel.append(actions);
})();
