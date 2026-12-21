// Расчётные блоки из двух исходных инструментов, с изоляцией идентификаторов.
(() => {

    // Значения по умолчанию как в листе «Расчет оболочки»
    const DEFAULTS = {
      farce: 4400,
      batonWeight: 500,
      diameter: 60,
      allowance: 7
    };

    // Точные значения строки 100 см (г на 100 см) для каждого диаметра
    const ROW_100_CM = {
      45: 1380,
      50: 1460,
      55: 1810,
      60: 2260,
      65: 2440,
      70: 2900,
      80: 3440,
      90: 4420,
      100: 5340,
      120: 6800
    };

    const farceInput = document.getElementById('simple-farceInput');
    const batonWeightInput = document.getElementById('simple-batonWeightInput');
    const diameterSelect = document.getElementById('simple-diameterSelect');
    const allowanceInput = document.getElementById('simple-allowanceInput');
    const resetBtn = document.getElementById('simple-resetBtn');

    const outBatonsCount = document.getElementById('simple-outBatonsCount');
    const outCleanLength = document.getElementById('simple-outCleanLength');
    const outFullCutLength = document.getElementById('simple-outFullCutLength');
    const outTotalMeters = document.getElementById('simple-outTotalMeters');

    // Форматирование числа с запятой и заданным количеством знаков после запятой
    function formatNum(value, decimals) {
      return Number(value).toLocaleString('ru-RU', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
    }

    // Мгновенный расчёт по формулам Excel
    function calculate() {
      try {
        const rawFarce = parseFloat(farceInput.value);
        const rawBaton = parseFloat(batonWeightInput.value);
        const diameter = parseInt(diameterSelect.value, 10);
        const rawAllowance = parseFloat(allowanceInput.value);

        const farce = Number.isFinite(rawFarce) && rawFarce > 0 ? rawFarce : 0;
        const batonWeight = Number.isFinite(rawBaton) && rawBaton > 0 ? rawBaton : 0;
        const allowance = Number.isFinite(rawAllowance) && rawAllowance >= 0 ? rawAllowance : 0;

        // 1. Количество батонов (шт): ROUNDUP(вес_фарша / вес_батона, 0)
        const batonsCount = batonWeight > 0 && farce > 0 ? Math.ceil(farce / batonWeight) : 0;

        // 2. Чистая длина одного батона (см): вес_батона / (значение_в_строке_100_см / 100)
        const row100Value = ROW_100_CM[diameter] ?? ROW_100_CM[DEFAULTS.diameter];
        const gramsPerCm = row100Value / 100;
        const cleanLength = batonWeight > 0 && gramsPerCm > 0 ? batonWeight / gramsPerCm : 0;

        // 3. Полная длина отрезка оболочки на 1 батон (см): чистая_длина + припуск
        const fullCutLength = cleanLength + allowance;

        // 4. Общая длина оболочки на всю партию (м): (полная_длина_на_1_батон * количество_батонов) / 100
        const totalMeters = (fullCutLength * batonsCount) / 100;

        outBatonsCount.textContent = String(batonsCount);
        outCleanLength.textContent = formatNum(cleanLength, 1);
        outFullCutLength.textContent = formatNum(fullCutLength, 1);
        outTotalMeters.textContent = formatNum(totalMeters, 1);
      } catch (err) {
        outBatonsCount.textContent = '0';
        outCleanLength.textContent = '0,0';
        outFullCutLength.textContent = '0,0';
        outTotalMeters.textContent = '0,0';
      }
    }

    // Сброс всех полей к значениям по умолчанию
    function resetCalculator() {
      farceInput.value = String(DEFAULTS.farce);
      batonWeightInput.value = String(DEFAULTS.batonWeight);
      diameterSelect.value = String(DEFAULTS.diameter);
      allowanceInput.value = String(DEFAULTS.allowance);
      calculate();
    }

    // Слушатели мгновенного пересчёта
    [farceInput, batonWeightInput, allowanceInput].forEach((el) => {
      el.addEventListener('input', calculate);
      el.addEventListener('change', calculate);
    });

    diameterSelect.addEventListener('change', calculate);
    resetBtn.addEventListener('click', resetCalculator);

    // Первичный расчёт при загрузке
    calculate();
  
})();
(() => {
// Presentation only. IDs and capacity values stay in the original calculator.
const materialLabel = {
  'Натуральные': 'Натуральная',
  'Коллагеновые': 'Коллаген',
  'Целлюлозные': 'Целлюлоза',
  'Полимерные': 'Полимер',
  'Полиамидные': 'Полиамид',
  'Фиброузные': 'Фиброуз',
  'Текстильные': 'Текстиль',
};
const casingNotes = {
  'nat-pork-32-34': 'Свиная черева',
  'nat-pork-34-36': 'Свиная черева',
  'nat-pork-36-38': 'Свиная черева',
  'nat-pork-38-40': 'Свиная черева',
  'nat-pork-40-42': 'Свиная черева',
  'nat-beef-38-40': 'Говяжья черева',
  'nat-beef-40-43': 'Говяжья черева',
  'nat-lamb-20-22': 'Баранья черева, Стандарт / Экстра',
  'nat-lamb-22-24': 'Баранья черева, Стандарт / Экстра',
  'nat-pork-bladder': 'Свиной пузырь, поштучно',
  'nat-beef-bung': 'Говяжья синюга, поштучно',
  'nat-beef-round': 'Говяжий круг',
  'nat-lamb-bung': 'Баранья синюга, поштучно',
  'col-straight-45': 'Прямая, для колбас',
  'col-ring-43': 'Кольцевая, для колбас',
  'col-easy-peel-45': 'Тонкая прямая, легко снимается',
  'col-boiled-65': 'Прямая, для варёных колбас',
  'col-ham-80': 'Для ветчины',
  'col-sardelka-32': 'Гофра для сарделек',
  'col-frank-straight-24': 'Прямая гофра для сосисок',
  'col-frank-ring-23': 'Кольцевая гофра для сосисок',
  'col-film-roll': 'Рулетная плёнка, ширина полотна',
  'cel-cut-65': 'Для колбас, готовый отрезок 35 см',
  'cel-cut-80': 'Для колбас, готовый отрезок 35 см',
  'cel-frank-24': 'Гофра для сосисок, 30 м',
  'cel-sardelka-32': 'Гофра для сарделек, 22 м',
  'cel-sheet-45-60': 'Плёнка в листах',
  'pol-aicel-40': 'Айцел, для сыровяления',
  'pol-fibrosmok-50': 'Фибросмок, для горячего копчения',
  'pa-frank-24': 'Гофра для сосисок',
  'pa-boiled-60': 'Для варёных колбас и ветчины',
  'pa-boiled-80': 'Для варёных колбас и ветчины',
  'pa-mortadella-120': 'Для мортаделлы',
  'pa-sardelka-32': 'Гофра для сарделек',
  'fib-cervelat-55': 'Для сервелата, рисунок под плесень',
  'fib-honeycomb-65': 'Соты в формовочной сетке',
  'fib-sewn-bung-60': 'Шитая баранья синюга, поштучно',
  'fib-festive': 'Шитые формы: шар, бутылка, ёлка и другие',
  'tex-net-100': 'Формовочная сетка',
  'tex-net-125': 'Формовочная сетка',
};
const specialSize = {
  'col-film-roll': 'полотно 0,4 м',
  'cel-sheet-45-60': 'лист 45 × 60 см',
  'fib-festive': 'фигурная',
};
function casingDisplay(casing) {
  const material = materialLabel[casing.filterKey] || casing.filterKey;
  const size = specialSize[casing.id] || casing.caliber.replace(/^калибр /, '');
  return {
    title: `${material} · ${size}`,
    detail: casingNotes[casing.id] || casing.name,
    material,
  };
}
function casingOptionLabel(casing) {
  const label = casingDisplay(casing);
  return `${label.title} / ${label.detail}`;
}


    // Полная база оболочек строго по справочной таблице
    const CASINGS_DATA = [
      // 1. НАТУРАЛЬНЫЕ
      {
        id: 'nat-pork-32-34',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Свиная черева',
        caliber: 'калибр 32/34 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.45,
        maxKg: 0.55
      },
      {
        id: 'nat-pork-34-36',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Свиная черева',
        caliber: 'калибр 34/36 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.55,
        maxKg: 0.65
      },
      {
        id: 'nat-pork-36-38',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Свиная черева',
        caliber: 'калибр 36/38 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.65,
        maxKg: 0.75
      },
      {
        id: 'nat-pork-38-40',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Свиная черева',
        caliber: 'калибр 38/40 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.75,
        maxKg: 0.85
      },
      {
        id: 'nat-pork-40-42',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Свиная черева',
        caliber: 'калибр 40/42 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.85,
        maxKg: 1.10
      },
      {
        id: 'nat-beef-38-40',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Говяжья черева',
        caliber: 'калибр 38/40 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.75,
        maxKg: 0.85
      },
      {
        id: 'nat-beef-40-43',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Говяжья черева',
        caliber: 'калибр 40/43 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.85,
        maxKg: 1.10
      },
      {
        id: 'nat-lamb-20-22',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Баранья черева (Стандарт, Экстра)',
        caliber: 'калибр 20/22 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.30,
        maxKg: 0.40
      },
      {
        id: 'nat-lamb-22-24',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Баранья черева (Стандарт, Экстра)',
        caliber: 'калибр 22/24 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.40,
        maxKg: 0.50
      },
      {
        id: 'nat-pork-bladder',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Свиные пузыри',
        caliber: 'калибр 20/25 см',
        unitType: 'piece',
        unitLabel: '1 шт',
        minKg: 0.80,
        maxKg: 1.50
      },
      {
        id: 'nat-beef-bung',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Говяжья синюга',
        caliber: 'калибр 95/115 мм',
        unitType: 'piece',
        unitLabel: '1 шт',
        minKg: 3.00,
        maxKg: 6.00
      },
      {
        id: 'nat-beef-round',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Говяжьи круга',
        caliber: 'калибр 55/60 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 2.10,
        maxKg: 2.80
      },
      {
        id: 'nat-lamb-bung',
        section: '1. НАТУРАЛЬНЫЕ',
        subsection: 'Натуральные оболочки',
        filterKey: 'Натуральные',
        name: 'Баранья синюга',
        caliber: 'калибр 70+ мм',
        unitType: 'piece',
        unitLabel: '1 шт',
        minKg: 1.00,
        maxKg: 1.50
      },

      // 2. ИСКУССТВЕННЫЕ — Коллагеновые
      {
        id: 'col-straight-45',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Колбасная (прямая)',
        caliber: 'калибр 45 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 1.20,
        maxKg: 1.38
      },
      {
        id: 'col-ring-43',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Колбасная (кольцевая)',
        caliber: 'калибр 43 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 1.10,
        maxKg: 1.20
      },
      {
        id: 'col-easy-peel-45',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Колбасная легкосъёмная (прямая, тонкая)',
        caliber: 'калибр 45 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 1.20,
        maxKg: 1.38
      },
      {
        id: 'col-boiled-65',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Для варёных колбас (прямая)',
        caliber: 'калибр 65 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 2.30,
        maxKg: 2.40
      },
      {
        id: 'col-ham-80',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Ветчинная',
        caliber: 'калибр 80 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 3.35,
        maxKg: 3.45
      },
      {
        id: 'col-sardelka-32',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Сарделечная (гофра)',
        caliber: 'калибр 32 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.45,
        maxKg: 0.55
      },
      {
        id: 'col-frank-straight-24',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Сосисочная прямая (гофра)',
        caliber: 'калибр 24 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.40,
        maxKg: 0.50
      },
      {
        id: 'col-frank-ring-23',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Сосисочная кольцевая (гофра)',
        caliber: 'калибр 23 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.35,
        maxKg: 0.45
      },
      {
        id: 'col-film-roll',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Коллагеновые',
        filterKey: 'Коллагеновые',
        name: 'Плёнка для рулетов',
        caliber: 'ширина полотна — 0,4 м',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 3.00,
        maxKg: 4.00
      },

      // 2. ИСКУССТВЕННЫЕ — Целлюлозные
      {
        id: 'cel-cut-65',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Целлюлозные',
        filterKey: 'Целлюлозные',
        name: 'Колбасная (отрезки по 35 см)',
        caliber: 'калибр 65 мм',
        unitType: 'cut35',
        unitLabel: '1 отрезок (35 см)',
        cutLengthCm: 35,
        minKg: 0.80,
        maxKg: 0.84
      },
      {
        id: 'cel-cut-80',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Целлюлозные',
        filterKey: 'Целлюлозные',
        name: 'Колбасная (отрезки по 35 см)',
        caliber: 'калибр 80 мм',
        unitType: 'cut35',
        unitLabel: '1 отрезок (35 см)',
        cutLengthCm: 35,
        minKg: 0.90,
        maxKg: 1.10
      },
      {
        id: 'cel-frank-24',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Целлюлозные',
        filterKey: 'Целлюлозные',
        name: 'Сосисочная (гофра, 30 м)',
        caliber: 'калибр 24 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.40,
        maxKg: 0.50
      },
      {
        id: 'cel-sardelka-32',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Целлюлозные',
        filterKey: 'Целлюлозные',
        name: 'Сарделечная (гофра, 22 м)',
        caliber: 'калибр 32 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.45,
        maxKg: 0.55
      },
      {
        id: 'cel-sheet-45-60',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Целлюлозные',
        filterKey: 'Целлюлозные',
        name: 'Плёнка листовая (размер 45 × 60 см)',
        caliber: 'лист 45 × 60 см',
        unitType: 'meter',
        unitLabel: '1 м (лист 45×60 см)',
        minKg: 3.00,
        maxKg: 4.00
      },

      // 2. ИСКУССТВЕННЫЕ — Полимерные
      {
        id: 'pol-aicel-40',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Полимерные',
        filterKey: 'Полимерные',
        name: 'Для сыровяления Айцел',
        caliber: 'калибр 40 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.80,
        maxKg: 1.10
      },
      {
        id: 'pol-fibrosmok-50',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Полимерные',
        filterKey: 'Полимерные',
        name: 'Для горячего копчения Фибросмок',
        caliber: 'калибр 50 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 1.60,
        maxKg: 2.10
      },

      // 2. ИСКУССТВЕННЫЕ — Полиамидные
      {
        id: 'pa-frank-24',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Полиамидные',
        filterKey: 'Полиамидные',
        name: 'Сосисочная (гофра)',
        caliber: 'калибр 24 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.40,
        maxKg: 0.50
      },
      {
        id: 'pa-boiled-60',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Полиамидные',
        filterKey: 'Полиамидные',
        name: 'Колбасная (для варёных и ветчинных колбас)',
        caliber: 'калибр 60 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 2.20,
        maxKg: 2.80
      },
      {
        id: 'pa-boiled-80',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Полиамидные',
        filterKey: 'Полиамидные',
        name: 'Колбасная (для варёных и ветчинных колбас)',
        caliber: 'калибр 80 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 5.00,
        maxKg: 5.50
      },
      {
        id: 'pa-mortadella-120',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Полиамидные',
        filterKey: 'Полиамидные',
        name: 'Колбасная (для Мортаделлы)',
        caliber: 'калибр 120 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 6.80,
        maxKg: 9.00
      },
      {
        id: 'pa-sardelka-32',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Полиамидные',
        filterKey: 'Полиамидные',
        name: 'Сарделечная (гофра)',
        caliber: 'калибр 32 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 0.45,
        maxKg: 0.55
      },

      // 2. ИСКУССТВЕННЫЕ — Фиброузные
      {
        id: 'fib-cervelat-55',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Фиброузные',
        filterKey: 'Фиброузные',
        name: 'Колбасная для сервелатов (с рисунком «плесень»)',
        caliber: 'калибр 55 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 2.00,
        maxKg: 2.40
      },
      {
        id: 'fib-honeycomb-65',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Фиброузные',
        filterKey: 'Фиброузные',
        name: 'Сотовая фиброузная в формовочной сетке',
        caliber: 'калибр 65 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 2.20,
        maxKg: 3.00
      },
      {
        id: 'fib-sewn-bung-60',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Фиброузные',
        filterKey: 'Фиброузные',
        name: 'Баранья синюга шитая',
        caliber: 'калибр 60 мм',
        unitType: 'piece',
        unitLabel: '1 шт',
        minKg: 0.80,
        maxKg: 0.90
      },
      {
        id: 'fib-festive',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Фиброузные',
        filterKey: 'Фиброузные',
        name: 'Праздничная шитая (шары, бутылки, ёлки и пр.)',
        caliber: 'фигурная',
        unitType: 'piece',
        unitLabel: '1 шт',
        minKg: 0.30,
        maxKg: 1.00
      },

      // 2. ИСКУССТВЕННЫЕ — Текстильные
      {
        id: 'tex-net-100',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Текстильные',
        filterKey: 'Текстильные',
        name: 'Сетка формовочная',
        caliber: 'калибр 100 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 6.60,
        maxKg: 7.00
      },
      {
        id: 'tex-net-125',
        section: '2. ИСКУССТВЕННЫЕ',
        subsection: 'Текстильные',
        filterKey: 'Текстильные',
        name: 'Сетка формовочная',
        caliber: 'калибр 125 мм',
        unitType: 'meter',
        unitLabel: '1 м',
        minKg: 7.50,
        maxKg: 8.50
      }
    ];

    const FILTER_CATEGORIES = [
      { key: 'ALL', label: 'Все категории' },
      { key: 'Натуральные', label: '1. Натуральные' },
      { key: 'Коллагеновые', label: 'Коллагеновые' },
      { key: 'Целлюлозные', label: 'Целлюлозные' },
      { key: 'Полимерные', label: 'Полимерные' },
      { key: 'Полиамидные', label: 'Полиамидные' },
      { key: 'Фиброузные', label: 'Фиброузные' },
      { key: 'Текстильные', label: 'Текстильные' }
    ];

    const DEFAULTS = {
      filterKey: 'ALL',
      casingId: 'nat-pork-32-34',
      densityPct: 50,
      farceGrams: 4400,
      batonWeightGrams: 500,
      allowanceCm: 7,
      wastePct: 0
    };

    // Состояние приложения
    let state = {
      filterKey: DEFAULTS.filterKey,
      casingId: DEFAULTS.casingId,
      densityPct: DEFAULTS.densityPct
    };

    // Ссылки на DOM-элементы
    const categoryFilterSelect = document.getElementById('pro-categoryFilterSelect');
    const casingSelect = document.getElementById('pro-casingSelect');
    const densitySlider = document.getElementById('pro-densitySlider');
    const densityPercentLabel = document.getElementById('pro-densityPercentLabel');
    const sliderMinLabel = document.getElementById('pro-sliderMinLabel');
    const sliderCurrentLabel = document.getElementById('pro-sliderCurrentLabel');
    const sliderMaxLabel = document.getElementById('pro-sliderMaxLabel');
    const densityPresetBtns = document.querySelectorAll('.density-preset-btn');

    const farceInput = document.getElementById('pro-farceInput');
    const batonWeightInput = document.getElementById('pro-batonWeightInput');
    const allowanceInput = document.getElementById('pro-allowanceInput');
    const wastePctInput = document.getElementById('pro-wastePctInput');

    const batonWeightRow = document.getElementById('pro-batonWeightRow');
    const allowanceRow = document.getElementById('pro-allowanceRow');
    const modeBadge = document.getElementById('pro-modeBadge');

    const meterResultsBlock = document.getElementById('pro-meterResultsBlock');
    const pieceResultsBlock = document.getElementById('pro-pieceResultsBlock');

    // Элементы вывода (метражные)
    const resMeterNormRange = document.getElementById('pro-resMeterNormRange');
    const resMeterCapacityKg = document.getElementById('pro-resMeterCapacityKg');
    const resMeterCapacityGcm = document.getElementById('pro-resMeterCapacityGcm');
    const resMeterBatons = document.getElementById('pro-resMeterBatons');
    const resMeterBatonsSub = document.getElementById('pro-resMeterBatonsSub');
    const resMeterCleanLen = document.getElementById('pro-resMeterCleanLen');
    const resMeterCutLen = document.getElementById('pro-resMeterCutLen');
    const resMeterTotalM = document.getElementById('pro-resMeterTotalM');
    const resMeterTotalSub = document.getElementById('pro-resMeterTotalSub');
    const resMeterRangeM = document.getElementById('pro-resMeterRangeM');

    // Элементы вывода (штучные / отрезковые)
    const resPieceCapacityTitle = document.getElementById('pro-resPieceCapacityTitle');
    const resPieceNormRange = document.getElementById('pro-resPieceNormRange');
    const resPieceCapacityKg = document.getElementById('pro-resPieceCapacityKg');
    const resPieceCapacityG = document.getElementById('pro-resPieceCapacityG');
    const resPieceCountTitle = document.getElementById('pro-resPieceCountTitle');
    const resPieceCountSub = document.getElementById('pro-resPieceCountSub');
    const resPieceCount = document.getElementById('pro-resPieceCount');
    const resPieceAvgLoad = document.getElementById('pro-resPieceAvgLoad');
    const resPieceRangeCount = document.getElementById('pro-resPieceRangeCount');
    const pieceLengthNoteRow = document.getElementById('pro-pieceLengthNoteRow');
    const resPieceTotalLength = document.getElementById('pro-resPieceTotalLength');

    const copyBtn = document.getElementById('pro-copyBtn');
    const resetBtn = document.getElementById('pro-resetBtn');
    const toastBox = document.getElementById('pro-toastBox');

    function formatRu(num, decimals) {
      return Number(num).toLocaleString('ru-RU', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
    }

    function getSelectedCasing() {
      return CASINGS_DATA.find((item) => item.id === state.casingId) || CASINGS_DATA[0];
    }

    // Инициализация списка категорий
    function initCategoryControls() {
      categoryFilterSelect.innerHTML = '';
      FILTER_CATEGORIES.forEach((cat) => {
        const count = cat.key === 'ALL'
          ? CASINGS_DATA.length
          : CASINGS_DATA.filter((i) => i.filterKey === cat.key).length;

        const opt = document.createElement('option');
        opt.value = cat.key;
        opt.textContent = `${cat.label} (${count})`;
        categoryFilterSelect.appendChild(opt);
      });
    }

    function setCategoryFilter(newKey) {
      state.filterKey = newKey;
      categoryFilterSelect.value = newKey;
      populateCasingDropdown();
      recalculate();
    }

    // Заполнение выпадающего списка оболочек с учётом выбранной категории
    function populateCasingDropdown() {
      const filtered = state.filterKey === 'ALL'
        ? CASINGS_DATA
        : CASINGS_DATA.filter((item) => item.filterKey === state.filterKey);

      casingSelect.innerHTML = '';

      if (state.filterKey === 'ALL') {
        // Группировка по подразделам
        const groups = new Map();
        filtered.forEach((item) => {
          const groupTitle = item.filterKey;
          if (!groups.has(groupTitle)) {
            groups.set(groupTitle, []);
          }
          groups.get(groupTitle).push(item);
        });

        groups.forEach((items, groupLabel) => {
          const optgroup = document.createElement('optgroup');
          optgroup.label = groupLabel;
          items.forEach((item) => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.textContent = casingOptionLabel(item);
            optgroup.appendChild(opt);
          });
          casingSelect.appendChild(optgroup);
        });
      } else {
        filtered.forEach((item) => {
          const opt = document.createElement('option');
          opt.value = item.id;
          opt.textContent = casingOptionLabel(item);
          casingSelect.appendChild(opt);
        });
      }

      // Если текущая выбранная оболочка не входит в отфильтрованный список, выбираем первую доступную
      const stillVisible = filtered.some((item) => item.id === state.casingId);
      if (!stillVisible && filtered.length > 0) {
        state.casingId = filtered[0].id;
      }
      casingSelect.value = state.casingId;
    }

    function updateDensityUI(casing, currentCapacityKg) {
      document.getElementById('pro-casingDetail').textContent = casingDisplay(casing).detail;
      const pct = state.densityPct;
      densitySlider.value = String(pct);

      let densityDesc = 'Средняя';
      if (pct === 0) densityDesc = 'Варёные (мин.)';
      else if (pct === 100) densityDesc = 'Копч. / с/в (макс.)';
      else if (pct < 50) densityDesc = 'Ближе к варёным';
      else if (pct > 50) densityDesc = 'Ближе к плотной';

      densityPercentLabel.textContent = `${pct}% (${densityDesc})`;

      const unitShort = casing.unitType === 'meter' ? 'кг/м' : 'кг';
      sliderMinLabel.textContent = `Мин: ${formatRu(casing.minKg, 2)} ${unitShort}`;
      sliderCurrentLabel.textContent = `Выбрано: ${formatRu(currentCapacityKg, 2)} ${unitShort}`;
      sliderMaxLabel.textContent = `Макс: ${formatRu(casing.maxKg, 2)} ${unitShort}`;

      densityPresetBtns.forEach((btn) => {
        btn.setAttribute('aria-pressed', Number(btn.dataset.density) === pct);
      });
    }

    // Главный пересчёт
    function recalculate() {
      try {
        const casing = getSelectedCasing();
        const ratio = state.densityPct / 100;
        const currentCapacityKg = casing.minKg + (casing.maxKg - casing.minKg) * ratio;

        const rawFarce = parseFloat(farceInput.value);
        const farceGrams = Number.isFinite(rawFarce) && rawFarce > 0 ? rawFarce : 0;

        const rawWaste = parseFloat(wastePctInput.value);
        const wastePct = Number.isFinite(rawWaste) && rawWaste >= 0 ? rawWaste : 0;
        const wasteMultiplier = 1 + wastePct / 100;

        updateDensityUI(casing, currentCapacityKg);

        if (casing.unitType === 'meter') {
          // Метражный режим
          modeBadge.textContent = `Метражная оболочка (${casing.unitLabel})`;
          batonWeightRow.classList.remove('hidden');
          allowanceRow.classList.remove('hidden');
          meterResultsBlock.classList.remove('hidden');
          pieceResultsBlock.classList.add('hidden');

          const rawBatonWeight = parseFloat(batonWeightInput.value);
          const batonWeightGrams = Number.isFinite(rawBatonWeight) && rawBatonWeight > 0 ? rawBatonWeight : 0;

          const rawAllowance = parseFloat(allowanceInput.value);
          const allowanceCm = Number.isFinite(rawAllowance) && rawAllowance >= 0 ? rawAllowance : 0;

          const gramsPerMeter = currentCapacityKg * 1000;
          const gramsPerCm = gramsPerMeter / 100;

          const batonsCount = (farceGrams > 0 && batonWeightGrams > 0)
            ? Math.ceil(farceGrams / batonWeightGrams)
            : 0;

          const avgActualBatonGrams = batonsCount > 0 ? farceGrams / batonsCount : 0;

          const cleanLenCm = (batonWeightGrams > 0 && gramsPerCm > 0)
            ? batonWeightGrams / gramsPerCm
            : 0;

          const cutLenCm = cleanLenCm > 0 ? cleanLenCm + allowanceCm : 0;
          const totalMeters = ((cutLenCm * batonsCount) / 100) * wasteMultiplier;

          // Расчёт вилки (при макс. плотности расход метров меньше, при мин. плотности — больше)
          const gramsPerCmMin = (casing.minKg * 1000) / 100;
          const gramsPerCmMax = (casing.maxKg * 1000) / 100;

          const cleanLenAtMaxDensity = (batonWeightGrams > 0 && gramsPerCmMax > 0) ? batonWeightGrams / gramsPerCmMax : 0;
          const cleanLenAtMinDensity = (batonWeightGrams > 0 && gramsPerCmMin > 0) ? batonWeightGrams / gramsPerCmMin : 0;

          const totalMetersAtMaxDensity = batonsCount > 0
            ? (((cleanLenAtMaxDensity + allowanceCm) * batonsCount) / 100) * wasteMultiplier
            : 0;
          const totalMetersAtMinDensity = batonsCount > 0
            ? (((cleanLenAtMinDensity + allowanceCm) * batonsCount) / 100) * wasteMultiplier
            : 0;

          resMeterNormRange.textContent = `Норма: ${formatRu(casing.minKg, 2)}–${formatRu(casing.maxKg, 2)} кг/м`;
          resMeterCapacityKg.textContent = `${formatRu(currentCapacityKg, 2)} кг/м`;
          resMeterCapacityGcm.textContent = `${formatRu(gramsPerCm, 2)} г/см`;

          resMeterBatons.textContent = String(batonsCount);
          resMeterBatonsSub.textContent = batonsCount > 0
            ? `Средний вес при равном делении: ~${Math.round(avgActualBatonGrams)} г`
            : 'Укажите массу фарша и вес батона';

          resMeterCleanLen.textContent = formatRu(cleanLenCm, 1);
          resMeterCutLen.textContent = formatRu(cutLenCm, 1);
          resMeterTotalM.textContent = `${formatRu(totalMeters, 2)} м`;
          resMeterTotalSub.textContent = wastePct > 0
            ? `Включая запас +${formatRu(wastePct, 0)}% (${batonsCount} отр. по ${formatRu(cutLenCm, 1)} см)`
            : `${batonsCount} отр. по ${formatRu(cutLenCm, 1)} см (без доп. запаса)`;

          resMeterRangeM.textContent = `${formatRu(totalMetersAtMaxDensity, 2)} – ${formatRu(totalMetersAtMinDensity, 2)} м`;
        } else {
          // Штучный / отрезковый режим
          const isCut35 = casing.unitType === 'cut35';
          modeBadge.textContent = isCut35 ? 'Отрезки по 35 см' : 'Штучная оболочка (1 шт)';

          batonWeightRow.classList.add('hidden');
          allowanceRow.classList.add('hidden');
          meterResultsBlock.classList.add('hidden');
          pieceResultsBlock.classList.remove('hidden');

          const capacityGrams = currentCapacityKg * 1000;
          const rawPieces = (farceGrams > 0 && capacityGrams > 0)
            ? Math.ceil((farceGrams / capacityGrams) * wasteMultiplier)
            : 0;

          const basePiecesNoWaste = (farceGrams > 0 && capacityGrams > 0)
            ? Math.ceil(farceGrams / capacityGrams)
            : 0;

          const avgLoadGrams = basePiecesNoWaste > 0 ? farceGrams / basePiecesNoWaste : 0;

          // Вилка количества единиц
          const minPieces = (farceGrams > 0 && casing.maxKg > 0)
            ? Math.ceil((farceGrams / (casing.maxKg * 1000)) * wasteMultiplier)
            : 0;
          const maxPieces = (farceGrams > 0 && casing.minKg > 0)
            ? Math.ceil((farceGrams / (casing.minKg * 1000)) * wasteMultiplier)
            : 0;

          resPieceCapacityTitle.textContent = isCut35
            ? 'Фаршеёмкость 1 отрезка (35 см)'
            : 'Фаршеёмкость 1 шт.';
          resPieceNormRange.textContent = `Норма: ${formatRu(casing.minKg, 2)}–${formatRu(casing.maxKg, 2)} кг на ${casing.unitLabel}`;
          resPieceCapacityKg.textContent = `${formatRu(currentCapacityKg, 2)} кг`;
          resPieceCapacityG.textContent = `${Math.round(capacityGrams).toLocaleString('ru-RU')} г`;

          resPieceCountTitle.textContent = isCut35
            ? 'Необходимое количество отрезков (шт)'
            : 'Необходимое количество оболочек (шт)';
          resPieceCountSub.textContent = wastePct > 0
            ? `С учётом запаса +${formatRu(wastePct, 0)}% (база без запаса: ${basePiecesNoWaste} шт.)`
            : 'Округлено в большую сторону до целой единицы';

          resPieceCount.textContent = `${rawPieces} шт.`;
          resPieceAvgLoad.textContent = `${Math.round(avgLoadGrams).toLocaleString('ru-RU')} г`;
          resPieceRangeCount.textContent = `${minPieces} – ${maxPieces} шт.`;

          if (isCut35) {
            pieceLengthNoteRow.classList.remove('hidden');
            const totalCutMeters = (rawPieces * 35) / 100;
            resPieceTotalLength.textContent = `${formatRu(totalCutMeters, 2)} м (${rawPieces} × 35 см)`;
          } else {
            pieceLengthNoteRow.classList.add('hidden');
          }
        }
      } catch (err) {
        console.error('Ошибка расчёта:', err);
      }
    }

    // Формирование текста для кнопки «Копировать расчёт»
    function buildSummaryText() {
      const casing = getSelectedCasing();
      const ratio = state.densityPct / 100;
      const currentCapacityKg = casing.minKg + (casing.maxKg - casing.minKg) * ratio;
      const farceGrams = Math.max(0, parseFloat(farceInput.value) || 0);
      const wastePct = Math.max(0, parseFloat(wastePctInput.value) || 0);

      const lines = [
        `РАСЧЁТ ОБОЛОЧКИ`,
        `Оболочка: ${casingOptionLabel(casing)}`,
        `Фаршеёмкость (${casing.unitLabel}): ${formatRu(currentCapacityKg, 2)} кг (норма ${formatRu(casing.minKg, 2)}–${formatRu(casing.maxKg, 2)} кг, плотность ${state.densityPct}%)`,
        `Исходный объём фарша: ${farceGrams} г`
      ];

      if (casing.unitType === 'meter') {
        const batonWeightGrams = Math.max(0, parseFloat(batonWeightInput.value) || 0);
        const allowanceCm = Math.max(0, parseFloat(allowanceInput.value) || 0);
        const gramsPerCm = (currentCapacityKg * 1000) / 100;
        const batonsCount = batonWeightGrams > 0 ? Math.ceil(farceGrams / batonWeightGrams) : 0;
        const cleanLenCm = gramsPerCm > 0 ? batonWeightGrams / gramsPerCm : 0;
        const cutLenCm = cleanLenCm + allowanceCm;
        const totalMeters = ((cutLenCm * batonsCount) / 100) * (1 + wastePct / 100);

        lines.push(`Вес 1 батона: ${batonWeightGrams} г`);
        lines.push(`Количество батонов: ${batonsCount} шт.`);
        lines.push(`Чистая длина 1 батона: ${formatRu(cleanLenCm, 1)} см`);
        lines.push(`Полная длина отрезка на 1 батон (с припуском ${formatRu(allowanceCm, 1)} см): ${formatRu(cutLenCm, 1)} см`);
        lines.push(`ИТОГО оболочки на партию: ${formatRu(totalMeters, 2)} м${wastePct > 0 ? ` (с запасом ${wastePct}%)` : ''}`);
      } else {
        const capacityGrams = currentCapacityKg * 1000;
        const pieces = capacityGrams > 0 ? Math.ceil((farceGrams / capacityGrams) * (1 + wastePct / 100)) : 0;
        const avgLoad = pieces > 0 ? Math.round(farceGrams / pieces) : 0;
        lines.push(`Необходимое количество (${casing.unitLabel}): ${pieces} шт.`);
        lines.push(`Средняя загрузка на единицу: ~${avgLoad} г`);
      }

      return lines.join('\n');
    }

    let toastTimer;

    function copyCalculation() {
      const field = document.getElementById('pro-copyFallback');
      field.value = buildSummaryText();
      field.hidden = false;
      field.focus();
      field.select();

      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        // Встроенный браузер может запретить автоматическое копирование.
      }
      clearTimeout(toastTimer);
      if (copied) {
        field.hidden = true;
        copyBtn.focus();
        toastBox.textContent = 'Расчёт скопирован.';
        toastTimer = setTimeout(() => toastBox.classList.add('hidden'), 2600);
      } else {
        toastBox.textContent = 'Копирование недоступно. Текст расчёта выделен.';
      }
      toastBox.classList.remove('hidden');
    }

    function resetAll() {
      clearTimeout(toastTimer);
      toastBox.classList.add('hidden');
      document.getElementById('pro-copyFallback').hidden = true;
      state.filterKey = DEFAULTS.filterKey;
      state.casingId = DEFAULTS.casingId;
      state.densityPct = DEFAULTS.densityPct;

      categoryFilterSelect.value = DEFAULTS.filterKey;
      farceInput.value = String(DEFAULTS.farceGrams);
      batonWeightInput.value = String(DEFAULTS.batonWeightGrams);
      allowanceInput.value = String(DEFAULTS.allowanceCm);
      wastePctInput.value = String(DEFAULTS.wastePct);

      populateCasingDropdown();
      recalculate();
    }

    // Привязка событий
    categoryFilterSelect.addEventListener('change', (e) => {
      setCategoryFilter(e.target.value);
    });

    casingSelect.addEventListener('change', (e) => {
      state.casingId = e.target.value;
      recalculate();
    });

    densitySlider.addEventListener('input', (e) => {
      state.densityPct = Number(e.target.value);
      recalculate();
    });

    densityPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.densityPct = Number(btn.dataset.density);
        recalculate();
      });
    });

    [farceInput, batonWeightInput, allowanceInput, wastePctInput].forEach((el) => {
      el.addEventListener('input', recalculate);
      el.addEventListener('change', recalculate);
    });

    copyBtn.addEventListener('click', copyCalculation);
    resetBtn.addEventListener('click', resetAll);

    // Первый запуск
    initCategoryControls();
    populateCasingDropdown();
    recalculate();
  
})();
