// Готовые рецептуры для калькулятора: только пряности и пищевые добавки.
// Источник — ГОСТ СССР, пересчёт со 100 кг на 1 кг несолёного сырья.
// Соль и нитрит натрия заменены нитритной солью (18 г на 1 кг). Состав утверждён Алексеем 05.10.2026.

const NS = ['Нитритная соль', 18];
const NUT_BOILED = 'Мускатный орех/кардамон';
const NUT_SMOKED = 'Кардамон/мускатный орех';

const g = (list) => list.map(([name, a]) => ({ name, unit: 'г', a, b: null, note: '', scale: true }));

export const PRESET_GROUPS = [
  {
    title: 'Варёные',
    gost: 'ГОСТ 23670-79',
    items: [
      { id: 'doktorskaya', name: 'Докторская', image: 'posts/57.jpg',
        spices: [NS, ['Сахар/декстроза', 2], [NUT_BOILED, 0.5]] },
      { id: 'lyubitelskaya', name: 'Любительская', image: 'posts/35.jpg',
        spices: [NS, ['Сахар/декстроза', 1.1], ['Перец белый', 0.85], [NUT_BOILED, 0.55]] },
      { id: 'molochnaya', name: 'Молочная', image: 'rubrics/emulsion.jpg',
        spices: [NS, ['Сахар/декстроза', 1.2], ['Перец белый', 1.2], ['Перец душистый', 0.8], [NUT_BOILED, 0.4]] },
    ],
  },
  {
    title: 'Сосиски и сардельки',
    gost: 'ГОСТ 23670-79',
    items: [
      { id: 'sosiski-molochnye', name: 'Сосиски Молочные', image: 'posts/54.jpg',
        spices: [NS, ['Сахар/декстроза', 1.2], ['Перец белый', 1.2], ['Перец душистый', 0.8], [NUT_BOILED, 0.4]] },
      { id: 'sosiski-slivochnye', name: 'Сосиски Сливочные', image: 'posts/56.jpg',
        spices: [NS, ['Сахар/декстроза', 1.2], ['Перец белый', 1.2], ['Перец душистый', 0.8], [NUT_BOILED, 0.4]] },
      { id: 'sardelki-svinye', name: 'Сардельки Свиные', image: 'posts/39.jpg',
        spices: [NS, ['Сахар/декстроза', 2], ['Перец белый', 1.3], ['Кориандр', 1.3], ['Чеснок сушёный', 0.3]] },
    ],
  },
  {
    title: 'Полукопчёные',
    gost: 'ГОСТ 16351-86',
    items: [
      { id: 'krakovskaya', name: 'Краковская', image: 'posts/43.jpg',
        spices: [NS, ['Сахар/декстроза', 1.35], ['Перец чёрный/белый', 1], ['Перец душистый', 0.9], ['Чеснок сушёный', 1]] },
      { id: 'okhotnichi', name: 'Охотничьи колбаски', image: 'posts/37.jpg',
        spices: [NS, ['Сахар/декстроза', 1.35], ['Перец чёрный/белый', 1], ['Перец душистый', 0.9], ['Чеснок сушёный', 1]] },
    ],
  },
  {
    title: 'Варено-копчёные',
    gost: 'ГОСТ 16290-86',
    items: [
      { id: 'servelat', name: 'Сервелат', image: 'posts/42.jpg',
        spices: [NS, ['Сахар/декстроза', 2], ['Перец чёрный/белый', 1.5], [NUT_SMOKED, 0.3]] },
      { id: 'moskovskaya', name: 'Московская', image: 'posts/41.jpg',
        spices: [NS, ['Сахар/декстроза', 2], ['Перец чёрный/белый', 1.5], [NUT_SMOKED, 0.3]] },
    ],
  },
  {
    title: 'Сырокопчёные',
    gost: 'ГОСТ 16131-86',
    items: [
      { id: 'braunshveigskaya', name: 'Брауншвейгская', image: 'rubrics/dry.jpg',
        spices: [NS, ['Сахар/декстроза', 2], ['Перец чёрный/белый', 1], [NUT_SMOKED, 0.3]] },
    ],
  },
];

// плоский справочник: id → рецептура (с группой и ГОСТом)
export const PRESETS = Object.fromEntries(
  PRESET_GROUPS.flatMap((gr) =>
    gr.items.map((p) => [p.id, { ...p, group: gr.title, gost: gr.gost, items: g(p.spices) }])
  )
);

// по галочке «Добавить фосфат/аскорбат», для всех изделий; дозировку можно поменять
export const EXTRA_DEFAULTS = g([['Фосфат', 3], ['Аскорбат натрия', 0.5]]);
