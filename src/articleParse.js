// Текст поста ↔ блоки статьи.
//
// parse(text)      — разбирает текст (вставленный из ВК или написанный в редакторе) на блоки
//                    {t:'p'|'h'|'ul'|'ol'|'q'|'kv'|'table'|'img'|'video', ...}.
// serialize(blocks) — обратная сборка: блоки → текст в том же формате,
//                    так что parse(serialize(статья)) даёт ту же статью.
//
// Формат текста:
//   пустая строка             — граница абзацев; строки подряд внутри абзаца идут через перенос (<br>)
//   ## Заголовок              — заголовок (так пишет обратная сборка)
//   📝 Рецепт (на 1 кг)       — короткая строка с «заголовочным» эмодзи тоже заголовок
//   Технология / Термообработка / Рецепт / Состав / Ингредиенты — одно слово-раздел тоже заголовок
//   ▪️ пункт  • пункт  - пункт — список (маркер не сохраняется)
//   1. пункт                  — нумерованный список
//   > цитата
//   ключ: значение            — строки паспорта сразу после заголовка «Паспорт изделия»
//   ~ ключ: значение          — строка паспорта в любом другом месте
//   | a | b |                 — таблица; первая строка — шапка, строка |---| после неё необязательна
//   [фото: ссылка | подпись]  [видео: ссылка | превью | подпись]
//   \текст                    — «как есть»: строка не превращается в заголовок или список
//   Внутри текста допустимы <b>, <i>, <a href="…">.

const HEAD_EMO = /^(📝|🗒️?|⚙️?|🔥|🔬|📌|📊|🧪|📉|🌡️?|❄️?|🔪|🌭|🧾|🧈|🧂|🥩|🍖|🧱|⏱️?|🚿|🍊|⚠️?|🔹|🔸)/u;
const WORD_HEAD = new Set(['Технология', 'Термообработка', 'Схема термообработки', 'Технология термообработки',
  'Рецепт 📝', 'Рецепт', 'Ингредиенты', 'Состав']);
// типовые названия разделов: в ВК они жирные, а при копировании жирность пропадает
const SECTION = /^(паспорт изделия|состав|состав \/ рецепт|рецепт|рецепт \(на [^)]*\)|ингредиенты|сырь[её]|сырь[её] и соотношение|пищевые добавки|подготовка сырья|подготовка и измельчение|технология|технология термообработки|термообработка[^.!?:]*|схема термообработки|формование|формирование|вымешивание|фарш и вымешивание|приготовление[^.!?:]*|посол|охлаждение|душирование[^.!?:]*|стабилизация|охлаждение и стабилизация|что получается|что получим|что в итоге|итог[^.!?:]*|типичные ошибки|важно|важный момент|технологическая схема[^.!?:]*|контрольные параметры[^.!?:]*|назначение изделия|вяление[^.!?:]*|что происходит|что дальше|введение[^.!?:]*)[.:]?$/iu;
const EMO_START = /^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
const BULLET = /^(?:▪️|▪|•|·|- \[ \]|-(?=\s))\s*/u;
const NUM = /^(\d{1,2})[.)]\s+/;
const KV = /^([^:<>|]{1,40}?):\s*(.*)$/;
const AMOUNT = /\d\s*(г|гр|кг|мл|шт)(?![\p{L}])/iu;

const plain = (s) => s.replace(/<[^>]+>/g, '').trim();

// Чем станет строка без явной разметки (## ▪️ 1. > ~ | [фото…]). sec — текст последнего заголовка.
function classify(line, sec) {
  const tx = plain(line);
  if (!tx) return 'empty';
  if (/паспорт/i.test(sec) && KV.test(tx) && /:\s*\S/.test(tx) && tx.length < 200 && !EMO_START.test(tx)) return 'kv';
  const bare = tx.replace(/^[^\p{L}\d]+/u, '').trim(); // без эмодзи в начале
  if ((HEAD_EMO.test(tx) && tx.length < 70 && !/[.;,!?]$/.test(tx) && !/^(🔹|🔸)/u.test(tx)) || WORD_HEAD.has(tx) || (bare.length < 60 && SECTION.test(bare) && !(/\s/.test(bare) && bare.endsWith('.')))) return 'h';
  if (BULLET.test(tx)) return 'ul';
  if (NUM.test(tx)) return 'ol';
  if (/паспорт/i.test(sec) && KV.test(tx) && tx.length < 200) return 'kv';
  if (/рецепт|состав|ингредиент/i.test(sec) && tx.length < 120 && AMOUNT.test(tx) && !EMO_START.test(tx)) return 'ul';
  return 'text';
}

// Явная разметка, которую пишет serialize (и можно набрать руками)
function explicit(line) {
  if (line.startsWith('## ')) return { t: 'h', x: line.slice(3) };
  if (line.startsWith('▪️ ')) return { t: 'ul', x: line.slice(3) };
  if (line.startsWith('> ')) return { t: 'q', x: line.slice(2) };
  if (line.startsWith('~ ')) return { t: 'kv', x: line.slice(2) };
  if (line.startsWith('|')) return { t: 'row', x: line };
  let m = /^\[фото:\s*(.*?)(?:\s+\|\s+(.*))?\]$/.exec(line);
  if (m) return { t: 'img', src: m[1], cap: m[2] };
  m = /^\[видео:\s*(.*?)(?:\s+\|\s+(.*?))?(?:\s+\|\s+(.*))?\]$/.exec(line);
  if (m) return { t: 'video', url: m[1], poster: m[2], cap: m[3] };
  if (/^\d{1,2}\. /.test(line)) return { t: 'ol', x: line.replace(/^\d{1,2}\. /, '') };
  return null;
}

const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

// Подпись, которую ВК оставляет на месте фото при копировании поста: «Заголовок, изображение №1»
const VK_PHOTO = /^(.*), изображение №\d+$/;

// Заголовок поста из ВК: первая строка, если она же стоит в подписи фото («…, изображение №1»).
// Возвращает { title, text } — text уже без этой строки.
export function splitTitle(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const first = lines.findIndex((l) => l.trim());
  if (first < 0) return { title: '', text: '' };
  const t = lines[first].trim();
  if (lines.some((l) => { const m = VK_PHOTO.exec(l.trim()); return m && m[1].trim() === t; })) {
    return { title: t, text: lines.slice(first + 1).join('\n') };
  }
  return { title: '', text: lines.join('\n') };
}

// grouped: строки подряд без пустой строки — один абзац (так пишет serialize, режим «Как текст»).
// Без него (текст, вставленный из ВК) каждая строка — отдельный абзац.
export function parse(text, { grouped = false } = {}) {
  const src = String(text || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const hasBlank = grouped;
  const blocks = [];
  let sec = '';
  let buf = [];          // строки текущего абзаца
  let table = null;      // строки текущей таблицы

  const flushP = () => {
    if (buf.length) blocks.push({ t: 'p', x: buf.join('<br>') });
    buf = [];
  };
  const flushTable = () => {
    if (!table) return;
    const rows = table.filter((r) => !/^\|?\s*:?-{3,}/.test(r)).map(cells);
    blocks.push({ t: 'table', head: rows[0] || [], rows: rows.slice(1) });
    table = null;
  };
  const flush = () => { flushP(); flushTable(); };
  const item = (t, x) => {
    flush();
    const last = blocks[blocks.length - 1];
    if (last && last.t === t && !last.closed) last.items.push(x);
    else blocks.push({ t, items: [x] });
  };
  const kv = (k, v) => {
    flush();
    const last = blocks[blocks.length - 1];
    if (last && last.t === 'kv' && !last.closed) last.rows.push([k, v]);
    else blocks.push({ t: 'kv', rows: [[k, v]] });
  };
  // пустая строка закрывает список/паспорт: следующий такой же блок начнётся заново
  const close = () => { flush(); const last = blocks[blocks.length - 1]; if (last) last.closed = true; };

  for (const raw of src.split('\n')) {
    const line = raw.replace(/[ \t]+$/, '');
    if (!line.trim()) { close(); continue; }

    // на месте фото в посте — пустой блок «Фото», ссылку или файл добавляют в редакторе
    if (!grouped && VK_PHOTO.test(line.trim())) { flush(); blocks.push({ t: 'img', src: '' }); continue; }

    if (line.startsWith('\\')) { flushTable(); buf.push(line.slice(1)); if (!hasBlank) flushP(); continue; }

    const e = explicit(line);
    if (e) {
      if (e.t === 'row') { flushP(); (table = table || []).push(line); continue; }
      flushTable();
      if (e.t === 'h') { flush(); sec = e.x; blocks.push({ t: 'h', x: e.x }); continue; }
      if (e.t === 'ul' || e.t === 'ol') { item(e.t, e.x); continue; }
      if (e.t === 'q') { flush(); blocks.push({ t: 'q', x: e.x }); continue; }
      if (e.t === 'kv') { const m = KV.exec(e.x); if (m) { kv(m[1].trim(), m[2].trim()); continue; } }
      if (e.t === 'img') { flush(); const b = { t: 'img', src: e.src }; if (e.cap) b.cap = e.cap; blocks.push(b); continue; }
      if (e.t === 'video') {
        flush(); const b = { t: 'video', url: e.url };
        if (e.poster) b.poster = e.poster; if (e.cap) b.cap = e.cap;
        blocks.push(b); continue;
      }
    }
    flushTable();

    const kind = classify(line, sec);
    const tx = line.trim();
    if (kind === 'h') { flush(); sec = plain(tx); blocks.push({ t: 'h', x: plain(tx) }); continue; }
    if (kind === 'ul') { item('ul', tx.replace(BULLET, '')); continue; }
    if (kind === 'ol') { item('ol', tx.replace(NUM, '')); continue; }
    if (kind === 'kv') { const m = KV.exec(plain(tx)); kv(m[1].trim(), m[2].trim()); continue; }
    buf.push(line);
    if (!hasBlank) flushP();
  }
  flush();
  blocks.forEach((b) => delete b.closed);
  return blocks;
}

// ---------- обратная сборка ----------

// строку абзаца, которую разбор принял бы за что-то другое, помечаем «\»
function esc(line, sec) {
  if (explicit(line) || line.startsWith('\\') || classify(line, sec) !== 'text' || line !== line.trimEnd() || !line.trim()) return '\\' + line;
  return line;
}
const cell = (c) => String(c).replace(/\|/g, '\\|');

export function serialize(blocks) {
  const out = [];
  let sec = '';
  for (const b of blocks) {
    switch (b.t) {
      case 'h': sec = b.x; out.push('## ' + b.x); break;
      case 'p': out.push(b.x.split('<br>').map((l) => esc(l, sec)).join('\n')); break;
      case 'q': out.push('> ' + b.x); break;
      case 'ul': out.push(b.items.map((it) => '▪️ ' + it).join('\n')); break;
      case 'ol': out.push(b.items.map((it, i) => `${i + 1}. ${it}`).join('\n')); break;
      case 'kv': out.push(b.rows.map(([k, v]) => '~ ' + k + ': ' + v).join('\n')); break;
      case 'table': out.push([b.head, ...b.rows].map((r) => '| ' + r.map(cell).join(' | ') + ' |').join('\n')); break;
      case 'img': out.push(`[фото: ${b.src}${b.cap ? ' | ' + b.cap : ''}]`); break;
      case 'video': out.push(`[видео: ${b.url}${b.poster || b.cap ? ' | ' + (b.poster || '') : ''}${b.cap ? ' | ' + b.cap : ''}]`); break;
      default: break;
    }
  }
  return out.join('\n\n');
}
