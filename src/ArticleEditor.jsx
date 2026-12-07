import React, { useEffect, useMemo, useRef, useState } from 'react';
import { callApi, loadArticle, resizeToJpeg } from './cloud.js';
import { ArticleBlocks, findRecipe } from './blocks.jsx';
import { parse, serialize, splitTitle } from './articleParse.js';
import TagsInput from './TagsInput.jsx';

// Редактор статьи в админке: вставил текст поста → блоки → предпросмотр → «Опубликовать».
// Публикация одним запросом к функции: текст в articles/<id>.json, пост с отметкой article в data.json.

const BLOCK_NAMES = {
  p: 'Абзац', h: 'Заголовок', ul: 'Список', ol: 'Нумерованный', q: 'Цитата',
  kv: 'Паспорт', table: 'Таблица', img: 'Фото', video: 'Видео',
};
const DRAFT_KEY = (id) => `adm-article-draft:${id ?? 'new'}`;
const nowLocal = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* нет хранилища — не страшно */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
};

// текст блока для правки и обратно (переносы строк ↔ <br>, пункты списка — по строке)
function toText(b) {
  switch (b.t) {
    case 'p': case 'q': return b.x.replace(/<br>/g, '\n');
    case 'h': return b.x;
    case 'ul': case 'ol': return b.items.join('\n');
    case 'kv': return b.rows.map(([k, v]) => `${k}: ${v}`).join('\n');
    case 'table': return serialize([b]);
    default: return '';
  }
}
function fromText(t, text, prev = {}) {
  const lines = text.split('\n');
  switch (t) {
    case 'p': case 'q': return { t, x: text.replace(/\n/g, '<br>') };
    case 'h': return { t, x: text.replace(/\n/g, ' ') };
    case 'ul': case 'ol': return { t, items: lines.filter((l) => l.trim()) };
    case 'kv': return { t, rows: lines.filter((l) => l.trim()).map((l) => { const i = l.indexOf(':'); return i < 0 ? [l.trim(), ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }) };
    case 'table': { const b = parse(text.split('\n').map((l) => (l.trim().startsWith('|') ? l : '| ' + l + ' |')).join('\n'))[0]; return b && b.t === 'table' ? b : { t, head: [''], rows: [] }; }
    case 'img': return { t, src: prev.src || prev.poster || '', ...(prev.cap ? { cap: prev.cap } : {}) };
    case 'video': return { t, url: prev.url || '', ...(prev.poster || prev.src ? { poster: prev.poster || prev.src } : {}), ...(prev.cap ? { cap: prev.cap } : {}) };
    default: return { t: 'p', x: text };
  }
}
const isText = (t) => !['img', 'video'].includes(t);

function PhotoButton({ label, onUrl, onErr, width = 720 }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const image = await resizeToJpeg(file, width, 0.85, true);
      const r = await callApi('uploadImage', { image });
      onUrl(r.url);
    } catch (err) { onErr('Фото: ' + err.message); }
    setBusy(false);
  };
  return (
    <>
      <button type="button" className="adm-btn" disabled={busy} onClick={() => ref.current?.click()}>{busy ? 'Загружаю…' : label}</button>
      <input ref={ref} type="file" accept="image/*" hidden onChange={pick} />
    </>
  );
}

function BlockEdit({ b, i, n, onChange, onMove, onRemove, onErr }) {
  const [text, setText] = useState(() => toText(b));
  // если блок поменялся снаружи (смена типа, перестановка) — обновить поле;
  // свои же правки не трогаем, иначе пропадали бы пустые строки при наборе
  const mine = useRef(b);
  useEffect(() => { if (b !== mine.current) { mine.current = b; setText(toText(b)); } }, [b]);
  const send = (nb) => { mine.current = nb; onChange(nb); };
  const set = (k, v) => {
    const next = { ...b, [k]: v };
    if (!v) delete next[k];
    onChange(next);
  };
  return (
    <div className="ed-block">
      <div className="ed-block-bar">
        <select className="ed-type" value={b.t} aria-label="Тип блока"
          onChange={(e) => onChange(fromText(e.target.value, isText(b.t) ? toText(b) : (b.cap || ''), b))}>
          {Object.entries(BLOCK_NAMES).map(([t, name]) => <option key={t} value={t}>{name}</option>)}
        </select>
        <button type="button" className="ed-icon" disabled={i === 0} onClick={() => onMove(-1)} aria-label="Выше">↑</button>
        <button type="button" className="ed-icon" disabled={i === n - 1} onClick={() => onMove(1)} aria-label="Ниже">↓</button>
        <button type="button" className="ed-icon danger" onClick={onRemove} aria-label="Удалить блок">✕</button>
      </div>
      {isText(b.t) && (
        <textarea
          className="adm-in ed-text"
          rows={Math.min(12, Math.max(b.t === 'h' ? 1 : 2, text.split('\n').length + 1))}
          value={text}
          placeholder={{ ul: 'По пункту на строку', ol: 'По пункту на строку', kv: 'Ключ: значение — по строке', table: '| шапка | шапка |\n| ячейка | ячейка |' }[b.t] || ''}
          onChange={(e) => { setText(e.target.value); send(fromText(b.t, e.target.value, b)); }}
        />
      )}
      {b.t === 'img' && (
        <>
          <input className="adm-in" type="url" placeholder="Ссылка на фото" value={b.src || ''} onChange={(e) => set('src', e.target.value)} />
          <div className="adm-photo">
            {b.src && <span className="adm-thumb" style={{ backgroundImage: `url(${b.src})` }} />}
            <PhotoButton label={b.src ? 'Заменить файлом' : 'Загрузить файл'} onUrl={(u) => set('src', u)} onErr={onErr} />
          </div>
          <input className="adm-in" placeholder="Подпись (необязательно)" value={b.cap || ''} onChange={(e) => set('cap', e.target.value)} />
        </>
      )}
      {b.t === 'video' && (
        <>
          <input className="adm-in" type="url" placeholder="Ссылка на видео ВК (https://vk.com/video-…)" value={b.url || ''} onChange={(e) => set('url', e.target.value)} />
          <input className="adm-in" type="url" placeholder="Ссылка на превью (картинку)" value={b.poster || ''} onChange={(e) => set('poster', e.target.value)} />
          <div className="adm-photo">
            {b.poster && <span className="adm-thumb" style={{ backgroundImage: `url(${b.poster})` }} />}
            <PhotoButton label={b.poster ? 'Заменить превью' : 'Превью файлом'} onUrl={(u) => set('poster', u)} onErr={onErr} />
          </div>
          <input className="adm-in" placeholder="Подпись (необязательно)" value={b.cap || ''} onChange={(e) => set('cap', e.target.value)} />
        </>
      )}
    </div>
  );
}

function AddBlock({ onAdd }) {
  return (
    <select className="ed-add" value="" aria-label="Добавить блок" onChange={(e) => e.target.value && onAdd(e.target.value)}>
      <option value="">+ блок</option>
      {Object.entries(BLOCK_NAMES).map(([t, name]) => <option key={t} value={t}>{name}</option>)}
    </select>
  );
}

export default function ArticleEditor({ post, data, types, onPublished, onClose }) {
  const isNew = !post;
  const key = DRAFT_KEY(post?.id);
  const [meta, setMeta] = useState(() => ({
    title: post?.title || '', rubric: post?.rubric || data.rubrics[0]?.id || '', type: post?.type || 'Рецепт',
    url: post?.url || '', date: post?.date || (isNew ? nowLocal() : ''), tags: post?.tags || [], image: post?.image || '',
    free: !!post?.free,
  }));
  const [blocks, setBlocks] = useState([]);
  const [loaded, setLoaded] = useState(isNew || !post.article);
  const [mode, setMode] = useState(isNew || !post?.article ? 'paste' : 'blocks');
  const [paste, setPaste] = useState('');
  const [asText, setAsText] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);   // черновик из прошлого раза
  const [armed, setArmed] = useState('');     // подтверждение вторым нажатием
  const [restored, setRestored] = useState(0); // после «Восстановить» поле тегов перечитывает черновик

  // текст существующей статьи из облака
  useEffect(() => {
    if (isNew || !post.article) return;
    loadArticle(post.id)
      .then(({ article: a }) => { setBlocks(a.blocks); setLoaded(true); })
      .catch((e) => { setMsg({ ok: false, text: `Не удалось загрузить текст статьи (${e.message}). Править можно после повторного открытия.` }); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // несохранённый черновик с прошлого раза
  useEffect(() => { const d = store.get(key); if (d && d.blocks?.length) setSaved(d); }, [key]);
  // черновик сохраняется на этом устройстве при каждой правке
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) return;
    store.set(key, { meta, blocks, at: Date.now() });
  }, [meta, blocks, key]);
  const edit = (fn) => { touched.current = true; fn(); };

  const setM = (k, v) => edit(() => setMeta((m) => ({ ...m, [k]: v })));
  const setB = (fn) => edit(() => setBlocks(fn));
  const err = (text) => setMsg({ ok: false, text });

  const doParse = () => {
    if (!paste.trim()) return err('Вставьте текст поста');
    if (blocks.length && armed !== 'parse') { setArmed('parse'); return setMsg({ ok: false, text: 'Текущие блоки заменятся разобранным текстом. Нажмите «Да, разобрать».' }); }
    setArmed('');
    // первая строка поста из ВК — заголовок (она же в подписи фото «…, изображение №1»)
    const { title, text } = splitTitle(paste);
    if (title && !meta.title.trim()) setM('title', title);
    const b = parse(text);
    setB(() => b);
    setMode('blocks');
    const photos = b.filter((x) => x.t === 'img' && !x.src).length;
    setMsg({ ok: true, text: `Разобрано блоков: ${b.length}.` + (title ? ` Заголовок: «${title}».` : '')
      + (photos ? ` Фото без ссылки: ${photos} — добавьте файл или ссылку в блоке «Фото».` : '') + ' Проверьте блоки и предпросмотр.' });
  };
  const openAsText = () => { setAsText(serialize(blocks)); setMode('text'); };
  const applyText = () => { setB(() => parse(asText, { grouped: true })); setMode('blocks'); setMsg({ ok: true, text: 'Текст применён.' }); };

  const update = (i, nb) => setB((bs) => bs.map((b, j) => (j === i ? nb : b)));
  const move = (i, d) => setB((bs) => { const a = [...bs]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; });
  const [undo, setUndo] = useState(null);
  const remove = (i) => { setUndo({ i, b: blocks[i] }); setB((bs) => bs.filter((_, j) => j !== i)); };
  const add = (i, t) => setB((bs) => { const a = [...bs]; a.splice(i, 0, fromText(t, '')); return a; });

  const recipe = useMemo(() => findRecipe(blocks), [blocks]);

  const publish = async () => {
    if (!meta.title.trim()) return err('Нужен заголовок');
    if (!meta.url.trim()) return err('Нужна ссылка на пост в ВК (на неё ведёт кнопка «Открыть в группе»)');
    if (!blocks.length) return err('В статье нет ни одного блока');
    if (!loaded) return err('Текст статьи ещё не загрузился');
    const noPhoto = blocks.findIndex((b) => b.t === 'img' && !b.src);
    if (noPhoto >= 0) return err(`Блок №${noPhoto + 1} «Фото» без картинки: загрузите файл, вставьте ссылку или удалите блок.`);
    const noVideo = blocks.findIndex((b) => b.t === 'video' && !b.url);
    if (noVideo >= 0) return err(`Блок №${noVideo + 1} «Видео» без ссылки на ролик.`);
    const id = isNew ? Math.max(0, ...data.posts.map((p) => Number(p.id) || 0)) + 1 : post.id;
    const clean = { ...(post || {}), ...meta, id, title: meta.title.trim(), url: meta.url.trim(), article: true };
    if (!clean.image) delete clean.image;
    if (!clean.date) delete clean.date;
    if (!clean.tags?.length) delete clean.tags;
    if (!clean.free) delete clean.free;
    const next = { ...data, posts: isNew ? [clean, ...data.posts] : data.posts.map((p) => (p.id === id ? clean : p)) };
    const article = { id, title: clean.title, blocks };
    setBusy(true); setMsg(null);
    try {
      await callApi('publish', { article, data: next });
      store.del(key);
      setMsg({ ok: true, text: 'Опубликовано. У читателей обновится при следующем открытии.' });
      onPublished(next, clean);
    } catch (e) {
      err(e.message + ' Черновик сохранён, можно нажать «Опубликовать» ещё раз.');
    }
    setBusy(false);
  };

  const close = () => {
    if (touched.current && armed !== 'close') { setArmed('close'); return setMsg({ ok: false, text: 'Есть неопубликованные правки (черновик сохранён на этом устройстве). Нажмите «Да, закрыть».' }); }
    onClose();
  };

  const preview = (
    <div className="ed-preview">
      <div className="ed-preview-label">Предпросмотр</div>
      <article className="rd-body">
        <h2 className="rd-title">{meta.title || 'Без заголовка'}</h2>
        <div className="rd-meta">
          <span>{meta.type}</span>
          <span>{data.rubrics.find((r) => r.id === meta.rubric)?.title}</span>
        </div>
        {blocks.length
          ? <ArticleBlocks blocks={blocks} url={meta.url} onCalc={(t) => setMsg({ ok: true, text: `Кнопка работает: в калькулятор уйдёт ${t.split('\n').length - 1} строк состава.` })} />
          : <p className="rd-state">Пока пусто — вставьте текст поста.</p>}
      </article>
    </div>
  );

  return (
    <div className="adm ed">
      <h2 className="adm-h">{isNew ? 'Новая статья' : 'Правка статьи'}</h2>

      {saved && (
        <div className="adm-msg ok">
          На этом устройстве есть неопубликованный черновик ({new Date(saved.at).toLocaleString('ru-RU')}).
          <div className="adm-actions">
            <button type="button" className="adm-btn" onClick={() => { setMeta(saved.meta); setRestored((n) => n + 1); setBlocks(saved.blocks); setLoaded(true); setMode('blocks'); setSaved(null); touched.current = true; }}>Восстановить</button>
            <button type="button" className="adm-btn ghost" onClick={() => { store.del(key); setSaved(null); }}>Не нужно</button>
          </div>
        </div>
      )}

      <details className="ed-meta" open={isNew}>
        <summary>Данные материала: {meta.title || 'без заголовка'}</summary>
        <label className="adm-l">Заголовок
          <textarea className="adm-in" rows={2} value={meta.title} onChange={(e) => setM('title', e.target.value)} />
        </label>
        <div className="adm-row">
          <label className="adm-l">Рубрика
            <select className="adm-in" value={meta.rubric} onChange={(e) => setM('rubric', e.target.value)}>
              {data.rubrics.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </label>
          <label className="adm-l">Тип
            <select className="adm-in" value={meta.type} onChange={(e) => setM('type', e.target.value)}>
              {types.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        </div>
        <label className="adm-l">Ссылка на пост в ВК
          <input className="adm-in" type="url" inputMode="url" value={meta.url} onChange={(e) => setM('url', e.target.value)} placeholder="https://vk.com/@podomashnemus-…" />
        </label>
        <label className="adm-l">Дата (для «Свежее»)
          <input className="adm-in" type="datetime-local" value={meta.date || ''} onChange={(e) => setM('date', e.target.value)} />
        </label>
        <label className="adm-l">Теги через запятую
          <TagsInput key={restored} tags={meta.tags} onChange={(t) => setM('tags', t)} />
        </label>
        <label className="ed-check">
          <input type="checkbox" checked={meta.free} onChange={(e) => setM('free', e.target.checked)} />
          <span>Открыта для всех, без подписки — её будут предлагать прочитать тем, у кого нет VK Donut</span>
        </label>
        <div className="adm-l">Обложка в списке
          <div className="adm-photo">
            <span className="adm-thumb" style={meta.image ? { backgroundImage: `url(${meta.image})` } : undefined}>{!meta.image && '📷'}</span>
            <PhotoButton label={meta.image ? 'Заменить' : 'Загрузить'} width={800} onUrl={(u) => setM('image', u)} onErr={err} />
            {meta.image && <button type="button" className="adm-btn ghost" onClick={() => setM('image', '')}>Убрать</button>}
          </div>
        </div>
      </details>

      <div className="ed-tabs" role="tablist">
        {[['paste', 'Вставить текст'], ['blocks', `Блоки (${blocks.length})`], ['text', 'Как текст'], ['preview', 'Предпросмотр']].map(([m, name]) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} className={'ed-tab' + (mode === m ? ' on' : '')}
            onClick={() => (m === 'text' ? openAsText() : setMode(m))}>{name}</button>
        ))}
      </div>

      <div className="ed-grid">
        <div className="ed-work">
          {mode === 'paste' && (
            <>
              <p className="adm-hint">Скопируйте текст поста из ВК целиком и вставьте сюда. Фото и видео добавьте потом блоками.</p>
              <textarea className="adm-in ed-text" rows={14} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="📊 Паспорт изделия&#10;Тип продукта: …&#10;&#10;📝 Рецепт (на 1 кг сырья)&#10;▪️ Свинина — 1000 г&#10;…" />
              <div className="adm-actions">
                <button type="button" className="adm-btn primary" onClick={doParse}>{armed === 'parse' ? 'Да, разобрать' : 'Разобрать в блоки'}</button>
              </div>
            </>
          )}

          {mode === 'blocks' && (
            !loaded ? <p className="rd-state">Загружаю текст статьи…</p> : (
              <>
                {undo && (
                  <div className="adm-msg ok">Блок удалён. <button type="button" className="adm-btn ghost" onClick={() => { setB((bs) => { const a = [...bs]; a.splice(undo.i, 0, undo.b); return a; }); setUndo(null); }}>Вернуть</button></div>
                )}
                <p className="adm-hint">
                  {recipe ? '✓ Кнопка «Пересчитать на мою массу» будет после состава рецепта.' : 'Кнопки пересчёта не будет: нет заголовка «Рецепт (на … кг)» со списком ингредиентов под ним.'}
                </p>
                <AddBlock onAdd={(t) => add(0, t)} />
                {blocks.map((b, i) => (
                  <React.Fragment key={i}>
                    <BlockEdit b={b} i={i} n={blocks.length} onErr={err}
                      onChange={(nb) => update(i, nb)} onMove={(d) => move(i, d)} onRemove={() => remove(i)} />
                    <AddBlock onAdd={(t) => add(i + 1, t)} />
                  </React.Fragment>
                ))}
              </>
            )
          )}

          {mode === 'text' && (
            <>
              <p className="adm-hint">## заголовок · ▪️ пункт · 1. пункт · ~ ключ: значение · [фото: ссылка | подпись] · [видео: ссылка | превью] · \ в начале строки — оставить как есть.</p>
              <textarea className="adm-in ed-text" rows={18} value={asText} onChange={(e) => setAsText(e.target.value)} />
              <div className="adm-actions">
                <button type="button" className="adm-btn primary" onClick={applyText}>Применить</button>
                <button type="button" className="adm-btn ghost" onClick={() => setMode('blocks')}>Отмена</button>
              </div>
            </>
          )}

          {mode === 'preview' && <div className="ed-preview-mobile">{preview}</div>}
        </div>
        <div className="ed-side">{preview}</div>
      </div>

      {msg && <p className={'adm-msg ' + (msg.ok ? 'ok' : 'err')}>{msg.text}</p>}
      <div className="adm-actions ed-bottom">
        <button type="button" className="adm-btn primary" disabled={busy} onClick={publish}>{busy ? 'Публикую…' : 'Опубликовать'}</button>
        <button type="button" className="adm-btn ghost" onClick={close}>{armed === 'close' ? 'Да, закрыть' : 'Закрыть'}</button>
      </div>
    </div>
  );
}
