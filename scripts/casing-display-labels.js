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
