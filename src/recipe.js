// Разбор рецепта в формате «По домашнему» и пересчёт на нужную массу сырья.
//
// Понимает строки вида:
//   ▪️ Нитритная соль - 18 г
//   ▪️ Филе грудки индейки — 500 г
//   Аскорбат натрия: 0,5 г
//   Перец 1–2 г
// Базу берёт из заголовка «Рецепт (на 1 кг сырья)», иначе считает, что рецепт на 1 кг.
// Строки без граммов (например «Оболочка 45 мм») попадают в список без пересчёта.

const NUM = String.raw`\d+(?:[.,]\d+)?`;
// единицы, которые пересчитываем, и которые оставляем как есть
const SCALE_UNITS = {
  'г': 'г', 'гр': 'г', 'грамм': 'г', 'граммов': 'г', 'грамма': 'г',
  'кг': 'кг', 'мл': 'мл', 'л': 'л', 'шт': 'шт', 'штук': 'шт', 'штуки': 'шт',
};
const KEEP_UNITS = ['мм', 'см', 'м', '%', '°c', '°с', '°'];

// заголовки, после которых ингредиенты заканчиваются
const STOP_RE = /^(?:[^\p{L}\d]*)(технолог|подготовк|фарш и|формован|термообработ|приготовлен|душирован|стабилизац|типичные ошибки|паспорт|#)/iu;
const BASE_RE = new RegExp(String.raw`на\s+(${NUM})\s*(кг|г)(?![а-яё])`, 'iu');
const LINE_RE = new RegExp(
  String.raw`^(?<name>.*?[\p{L})»"])\s*(?:[-–—:]\s*)?(?<a>${NUM})(?:\s*[-–—]\s*(?<b>${NUM}))?\s*(?<unit>[a-zа-яё°%]+)?\.?(?:\s*(?<tail>\(.*\)))?\s*$`,
  'iu'
);

// граммы первыми: «2 г ПЧМ», «18 г нитритной соли» (единица обязательна, чтобы не путать с нумерацией шагов)
const AMOUNT_FIRST_RE = new RegExp(
  String.raw`^(?<a>${NUM})(?:\s*[-–—]\s*(?<b>${NUM}))?\s*(?<unit>[a-zа-яё]+)\.?\s+(?<name>\p{L}.*)$`,
  'iu'
);

// количество в конце строки, когда в названии есть своё число: «Молоко 3,2 % — 330 г», «Грудинка 50/50 — 500 г»
const LAST_AMOUNT_RE = new RegExp(
  String.raw`^(?<name>.*?\p{L}.*?\S)\s*(?:[-–—:]\s*)?(?<![\d/.,])(?<a>${NUM})(?:\s*[-–—]\s*(?<b>${NUM}))?\s*(?<unit>г|гр|грамм|граммов|грамма|кг|мл|л|шт|штук|штуки)\.?\s*$`,
  'iu'
);

// привычные сокращения: в чек-листе показываем полное название
const ABBR = {
  'НС': 'Нитритная соль',
  'ПЧМ': 'Перец чёрный молотый',
  'ПДМ': 'Перец душистый молотый',
  'ПКМ': 'Перец красный молотый',
};
const ABBR_RE = new RegExp(String.raw`(?<![\p{L}])(${Object.keys(ABBR).join('|')})(?![\p{L}])`, 'giu');
export function expandAbbr(name) {
  return name.replace(ABBR_RE, (m) => ABBR[m.toUpperCase()] ?? m);
}

const toNum = (s) => parseFloat(String(s).replace(',', '.'));

function cleanLine(raw) {
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '') // эмодзи
    .replace(/^[\s▪•·*\-–—●○■□✓✔]+/u, '') // маркеры списка
    .replace(/[\s;]+$/u, '') // «20 г;» — точка с запятой в конце строки
    .trim();
}

export function parseRecipe(text) {
  const lines = text.split(/\r?\n/);
  let baseKg = null;
  let started = false; // встретили заголовок «Рецепт»
  const items = [];

  for (const raw of lines) {
    const line = cleanLine(raw);
    if (!line) continue;

    // заголовок рецепта и база
    if (/рецепт|состав|сырь[её] на|на\s+\d/i.test(line) && !LINE_RE.test(line.replace(BASE_RE, ''))) {
      const m = line.match(BASE_RE);
      if (m && baseKg == null) baseKg = m[2].toLowerCase() === 'кг' ? toNum(m[1]) : toNum(m[1]) / 1000;
      if (/рецепт|состав/i.test(line)) started = true;
      continue;
    }
    if (STOP_RE.test(line)) {
      if (items.length) break; // ингредиенты закончились
      continue;
    }

    const m = line.match(LINE_RE);
    if (m) {
      const unitRaw = (m.groups.unit || '').toLowerCase();
      // число без единицы («ПЧМ 2») считаем граммами
      const unit = unitRaw ? SCALE_UNITS[unitRaw] : 'г';
      const name = expandAbbr(m.groups.name.replace(/[\s\-–—:]+$/, '').trim());
      if (unit) {
        items.push({
          name, unit,
          a: toNum(m.groups.a),
          b: m.groups.b ? toNum(m.groups.b) : null,
          note: m.groups.tail || '',
          scale: true,
        });
        continue;
      }
      if (KEEP_UNITS.includes(unitRaw)) {
        // размеры, проценты и т.п. оставляем как написано
        if (started || items.length) items.push({ name: line, scale: false });
        continue;
      }
    }
    const l = line.match(LAST_AMOUNT_RE);
    if (l) {
      items.push({
        name: expandAbbr(l.groups.name.replace(/[\s\-–—:]+$/, '').trim()),
        unit: SCALE_UNITS[l.groups.unit.toLowerCase()],
        a: toNum(l.groups.a),
        b: l.groups.b ? toNum(l.groups.b) : null,
        note: '',
        scale: true,
      });
      continue;
    }
    const f = line.match(AMOUNT_FIRST_RE);
    if (f && SCALE_UNITS[f.groups.unit.toLowerCase()]) {
      items.push({
        name: (n => n[0].toUpperCase() + n.slice(1))(expandAbbr(f.groups.name.trim())),
        unit: SCALE_UNITS[f.groups.unit.toLowerCase()],
        a: toNum(f.groups.a),
        b: f.groups.b ? toNum(f.groups.b) : null,
        note: '',
        scale: true,
      });
      continue;
    }
    // строка без количества внутри списка ингредиентов (например «Оболочка коллагеновая»)
    if ((started || items.length) && line.length < 80 && !/[.!?]$/.test(line)) {
      items.push({ name: line, scale: false });
    }
  }

  // хвостовые строки без количества после последнего ингредиента не нужны, если это явно не ингредиенты
  return { baseKg: baseKg ?? 1, baseFound: baseKg != null, items };
}

export function fmtAmount(v, unit) {
  // всё весовое показываем в граммах, объём в миллилитрах
  let out = v;
  let u = unit;
  if (unit === 'кг') { out = v * 1000; u = 'г'; }
  if (unit === 'л') { out = v * 1000; u = 'мл'; }
  const abs = Math.abs(out);
  // штуки целыми, граммы: до 1 г сотые, до 100 г десятые, дальше целые
  const digits = u === 'шт' ? 0 : abs < 1 ? 2 : abs < 100 ? 1 : 0;
  const str = out.toLocaleString('ru-RU', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  return `${str} ${u}`;
}

export function scaleItems(items, factor) {
  return items.map((it) => {
    if (!it.scale) return { ...it, amount: null };
    const a = it.a * factor;
    const b = it.b != null ? it.b * factor : null;
    let amount = fmtAmount(a, it.unit);
    if (b != null) amount = `${fmtAmount(a, it.unit).split(' ')[0]}–${fmtAmount(b, it.unit)}`;
    return { ...it, amount };
  });
}
